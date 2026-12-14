import {
  BadRequestException,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from "@nestjs/common";
import type { Prisma } from "@prisma/client";

import type { AuthenticatedUser } from "../../common/types/authenticated-user.js";
import { sanitizeHtml, sanitizePlainText } from "../../common/utils/sanitize.js";
import { PrismaService } from "../../prisma/prisma.service.js";
import { AuditService } from "../audit/audit.service.js";
import type { CreateBoardNoteDto } from "./dto/create-board-note.dto.js";
import type { UpdateBoardNoteDto } from "./dto/update-board-note.dto.js";

const NOTE_INCLUDE = {
  author: { select: { id: true, name: true } },
} satisfies Prisma.BoardNoteInclude;

type NoteWithAuthor = Prisma.BoardNoteGetPayload<{
  include: typeof NOTE_INCLUDE;
}>;

export type BoardNoteSummary = {
  id: string;
  classId: string;
  authorId: string | null;
  authorName: string | null;
  title: string | null;
  content: string;
  color: string;
  pinned: boolean;
  createdAt: Date;
  updatedAt: Date;
};

type ClassroomScope = {
  id: string;
  name: string;
  schoolId: string;
  homeroomTeacherId: string | null;
};

@Injectable()
export class BoardService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly audit: AuditService,
  ) {}

  async list(
    actor: AuthenticatedUser,
    classId?: string,
  ): Promise<{ items: BoardNoteSummary[]; total: number }> {
    if (!classId) throw new BadRequestException("classId is required");
    const classroom = await this.getClassroom(classId);
    await this.assertCanView(actor, classroom);

    const notes = await this.prisma.boardNote.findMany({
      where: { classId },
      include: NOTE_INCLUDE,
      orderBy: [{ pinned: "desc" }, { createdAt: "desc" }],
    });

    return { items: notes.map((note) => this.toSummary(note)), total: notes.length };
  }

  async create(
    actor: AuthenticatedUser,
    dto: CreateBoardNoteDto,
  ): Promise<BoardNoteSummary> {
    const classroom = await this.getClassroom(dto.classId);
    await this.assertCanManage(actor, classroom);

    // Sanitize user input to prevent XSS
    const sanitizedTitle = sanitizePlainText(dto.title);
    const sanitizedContent = sanitizeHtml(dto.content);

    if (!sanitizedContent) {
      throw new BadRequestException("Note content cannot be empty");
    }

    const created = await this.prisma.boardNote.create({
      data: {
        classId: classroom.id,
        authorId: actor.id,
        title: sanitizedTitle,
        content: sanitizedContent,
        color: dto.color ?? "yellow",
        pinned: dto.pinned ?? false,
      },
      include: NOTE_INCLUDE,
    });

    const students = await this.prisma.user.findMany({
      where: { classId: classroom.id, role: "STUDENT", status: "ACTIVE" },
      select: { id: true, schoolId: true },
    });
    if (students.length > 0) {
      const preview = created.title?.trim() || created.content.slice(0, 80);
      await this.prisma.notification.createMany({
        data: students.map((student) => ({
          recipientId: student.id,
          actorId: actor.id,
          schoolId: student.schoolId ?? classroom.schoolId,
          type: "board_note",
          title: `New note in ${classroom.name}`,
          body: `${actor.name}: ${preview}`,
          link: `/student/classes/${dto.classId}#note-${created.id}`,
        })),
      });
    }

    if (actor.role === "ADMIN") {
      await this.audit.record({ actorId: actor.id, schoolId: actor.schoolId ?? null, action: "CREATE", entity: "board_note", entityId: created.id, after: { classId: created.classId, title: created.title }, metadata: { source: "board.create" } });
    }
    return this.toSummary(created);
  }

  async update(
    actor: AuthenticatedUser,
    id: string,
    dto: UpdateBoardNoteDto,
  ): Promise<BoardNoteSummary> {
    const existing = await this.prisma.boardNote.findUnique({
      where: { id },
      include: { ...NOTE_INCLUDE, class: true },
    });
    if (!existing) throw new NotFoundException("Board note not found");
    await this.assertCanManage(actor, existing.class);

    // Sanitize user input to prevent XSS
    const data: Prisma.BoardNoteUpdateInput = {};

    if (dto.title !== undefined) {
      data.title = sanitizePlainText(dto.title);
    }

    if (dto.content !== undefined) {
      const sanitizedContent = sanitizeHtml(dto.content);
      if (!sanitizedContent) {
        throw new BadRequestException("Note content cannot be empty");
      }
      data.content = sanitizedContent;
    }

    if (dto.color !== undefined) {
      data.color = dto.color;
    }

    if (dto.pinned !== undefined) {
      data.pinned = dto.pinned;
    }

    const updated = await this.prisma.boardNote.update({
      where: { id },
      data,
      include: NOTE_INCLUDE,
    });

    if (actor.role === "ADMIN") {
      await this.audit.record({ actorId: actor.id, schoolId: actor.schoolId ?? null, action: "UPDATE", entity: "board_note", entityId: updated.id, before: { title: existing.title }, after: { title: updated.title }, metadata: { source: "board.update" } });
    }
    return this.toSummary(updated);
  }

  async remove(
    actor: AuthenticatedUser,
    id: string,
  ): Promise<{ id: string }> {
    const existing = await this.prisma.boardNote.findUnique({
      where: { id },
      include: { class: true },
    });
    if (!existing) throw new NotFoundException("Board note not found");
    await this.assertCanManage(actor, existing.class);
    await this.prisma.boardNote.delete({ where: { id } });
    if (actor.role === "ADMIN") {
      await this.audit.record({ actorId: actor.id, schoolId: actor.schoolId ?? null, action: "DELETE", entity: "board_note", entityId: id, before: { title: existing.title, classId: existing.classId }, metadata: { source: "board.remove" } });
    }
    return { id };
  }

  private getClassroom(classId: string): Promise<ClassroomScope> {
    return this.prisma.class
      .findUnique({
        where: { id: classId },
        select: {
          id: true,
          name: true,
          schoolId: true,
          homeroomTeacherId: true,
        },
      })
      .then((classroom) => {
        if (!classroom) throw new NotFoundException("Class not found");
        return classroom;
      });
  }

  private async assertCanView(
    actor: AuthenticatedUser,
    classroom: ClassroomScope,
  ): Promise<void> {
    if (actor.role === "SUPERADMIN") return;
    if (!actor.schoolId || classroom.schoolId !== actor.schoolId) {
      throw new ForbiddenException("Access denied");
    }
    if (actor.role === "STUDENT") {
      if (actor.classId !== classroom.id) {
        throw new ForbiddenException("You can only view your own class board");
      }
      return;
    }
    if (actor.role === "TEACHER") {
      await this.assertTeacherClass(actor.id, classroom);
    }
  }

  private async assertCanManage(
    actor: AuthenticatedUser,
    classroom: ClassroomScope,
  ): Promise<void> {
    if (actor.role === "SUPERADMIN") return;
    if (!actor.schoolId || classroom.schoolId !== actor.schoolId) {
      throw new ForbiddenException("Access denied");
    }
    if (actor.role === "TEACHER") {
      await this.assertTeacherClass(actor.id, classroom);
      return;
    }
    if (actor.role === "STUDENT") {
      throw new ForbiddenException("Students cannot edit the class board");
    }
  }

  private async assertTeacherClass(
    teacherId: string,
    classroom: ClassroomScope,
  ): Promise<void> {
    if (classroom.homeroomTeacherId === teacherId) return;
    const [teaches, assigned] = await Promise.all([
      this.prisma.course.count({
        where: { classId: classroom.id, teacherId },
      }),
      this.prisma.classTeacher.count({
        where: { classId: classroom.id, teacherId },
      }),
    ]);
    if (teaches === 0 && assigned === 0) {
      throw new ForbiddenException("You can only open your own classes");
    }
  }

  private toSummary(note: NoteWithAuthor): BoardNoteSummary {
    return {
      id: note.id,
      classId: note.classId,
      authorId: note.authorId,
      authorName: note.author?.name ?? null,
      title: note.title,
      content: note.content,
      color: note.color,
      pinned: note.pinned,
      createdAt: note.createdAt,
      updatedAt: note.updatedAt,
    };
  }
}
