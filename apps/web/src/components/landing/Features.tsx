import { Icon } from "@/components/ui/Icon";

export function Features() {
  return (
    <section id="features" className="band b-features">
      <span
        aria-hidden="true"
        className="blob"
        data-speed={-0.1}
        style={{
          width: 380,
          height: 380,
          background: "#2548F5",
          right: -100,
          top: "8%",
        }}
      />

      <div className="wrap mx-auto max-w-[1600px] px-6 py-16 lg:px-14">
        <h2 className="rv max-w-2xl text-3xl font-bold leading-tight sm:text-5xl">
          Everything your class needs, without the hassle.
        </h2>

        <div className="mt-12 grid gap-4 md:grid-cols-12">
          <div className="tile rv md:col-span-7">
            <span className="ico">
              <Icon name="quiz" />
            </span>
            <h3 className="mt-4 text-2xl font-bold">Quizzes and assignments</h3>
            <p className="mt-1 max-w-md text-mute">
              Five question types and assignments. Multiple choice auto-graded.
            </p>

            <p className="mt-4 text-sm text-mute">
              Multiple choice, short answer, video assignment, link assignment, and
              file upload.
            </p>
          </div>

          <div
            className="tile rv text-onb md:col-span-5"
            style={{ background: "var(--brand)" }}
          >
            <span className="ico">
              <Icon name="ok" />
            </span>
            <h3 className="mt-4 text-2xl font-bold">Attendance</h3>
            <p className="mt-1 opacity-85">
              Record attendance per session or in bulk. Export to PDF and Excel.
            </p>
          </div>

          <div className="tile rv md:col-span-4">
            <span className="ico">
              <Icon name="book" />
            </span>
            <h3 className="mt-4 text-xl font-bold">Courses and materials</h3>
            <p className="mt-1 text-mute">
              Modules, lessons, YouTube videos, and document attachments. Published when
              ready.
            </p>
          </div>

          <div className="tile rv md:col-span-4">
            <span className="ico">
              <Icon name="mega" />
            </span>
            <h3 className="mt-4 text-xl font-bold">Announcements</h3>
            <p className="mt-1 text-mute">
              Pin important info and schedule publish time.
            </p>
            <div
              className="panel mt-4 flex items-start gap-3 p-3 text-sm"
              aria-hidden="true"
            >
              <i className="mt-1.5 h-2.5 w-2.5 shrink-0 rounded-full bg-sun" />
              <span className="font-semibold">
                Midterm exam starts next Monday.
              </span>
            </div>
          </div>

          <div className="tile rv md:col-span-4">
            <span className="ico">
              <Icon name="award" />
            </span>
            <h3 className="mt-4 text-xl font-bold">Progress and certificates</h3>
            <p className="mt-1 text-mute">
              Track progress per lesson. PDF certificates issued automatically when a course
              is completed.
            </p>
          </div>

          <div className="tile rv grid gap-6 md:col-span-12 md:grid-cols-3">
            <div className="flex gap-4">
              <span className="ico">
                <Icon name="user" />
              </span>
              <div>
                <h3 className="font-bold">Sign in with Google</h3>
                <p className="mt-1 text-sm text-mute">
                  Or email and password. You are redirected to the dashboard for your
                  role.
                </p>
              </div>
            </div>

            <div className="flex gap-4">
              <span className="ico">
                <Icon name="upload" />
              </span>
              <div>
                <h3 className="font-bold">Bulk accounts</h3>
                <p className="mt-1 text-sm text-mute">
                  Upload CSV to create student accounts. Initial passwords are sent
                  by email.
                </p>
              </div>
            </div>

            <div className="flex gap-4">
              <span className="ico">
                <Icon name="shield" />
              </span>
              <div>
                <h3 className="font-bold">Role-based access</h3>
                <p className="mt-1 text-sm text-mute">
                  Each user only sees their own dashboard.
                </p>
              </div>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
