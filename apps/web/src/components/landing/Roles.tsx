import Link from "next/link";

import { Icon } from "@/components/ui/Icon";
import { roles } from "@/data/landing";

export function Roles() {
  return (
    <section id="roles" className="band b-roles">
      <span
        aria-hidden="true"
        className="blob"
        data-speed={0.1}
        style={{
          width: 380,
          height: 380,
          background: "#FF7A1A",
          left: -100,
          bottom: 0,
        }}
      />

      <div className="wrap mx-auto max-w-[1600px] px-6 py-16 lg:px-14">
        <h2 className="rv max-w-2xl text-3xl font-bold leading-tight sm:text-5xl">
          One login, three dashboards.
        </h2>
        <p className="rv mt-5 max-w-2xl text-lg text-mute">
          Every school gets its own free subdomain, ready in minutes. Easily
          customize your school domain, branding, and colors &mdash; no setup or
          extra cost required.
        </p>

        <div className="rv mt-12 grid gap-px overflow-hidden rounded-3xl border border-line bg-line md:grid-cols-3">
          {roles.map((role) => (
            <div key={role.name} className="bg-surface p-7">
              <span className="ico">
                <Icon name={role.icon} />
              </span>
              <h3 className="mt-5 text-xl font-bold">{role.name}</h3>
              <Link
                href={role.href}
                className="mt-1 block text-sm font-bold text-brand hover:underline"
              >
                {role.path}
              </Link>
              <ul className="mt-5 space-y-2.5 text-[15px] text-mute">
                {role.perks.map((perk) => (
                  <li key={perk} className="flex gap-2">
                    <span className="mt-1 h-4 w-4 shrink-0 text-sun">
                      <Icon name="check" className="h-4 w-4" />
                    </span>
                    {perk}
                  </li>
                ))}
              </ul>
            </div>
          ))}
        </div>
      </div>
    </section>
  );
}
