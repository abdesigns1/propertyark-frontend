import type { Property } from "@/features/properties/types";
import {
  formatAdminDate,
  getVendorKycLabel,
  isUserSuspended,
} from "@/features/admin/lib/user-display";
import type { AdminUser } from "@/services/admin.service";

function ReportField({ label, value }: { label: string; value: string }) {
  return (
    <div>
      <dt className="text-xs font-medium uppercase tracking-wide text-muted-foreground">
        {label}
      </dt>
      <dd className="mt-1 break-words font-medium">{value}</dd>
    </div>
  );
}

export function AdminUserPrintReport({
  user,
  properties,
  propertiesUnavailable,
  generatedAt,
}: {
  user: AdminUser;
  properties: Property[];
  propertiesUnavailable: boolean;
  generatedAt: string | null;
}) {
  const isVendor = user.role.toUpperCase() === "VENDOR";

  return (
    <article className="admin-user-print-report mx-auto max-w-[190mm] bg-white text-[#101826]">
      <header className="flex items-start justify-between gap-6 border-b-2 border-[#004ac6] pb-5">
        <div>
          <p className="text-xl font-bold text-[#004ac6]">PropertyArk</p>
          <h1 className="mt-3 text-2xl font-semibold">Account report</h1>
          <p className="mt-1 text-sm text-[#5b6472]">
            Administrative profile summary
          </p>
        </div>
        <div className="text-right text-xs leading-5 text-[#5b6472]">
          <p>Generated</p>
          <p className="font-medium text-[#101826]">{generatedAt ?? "—"}</p>
        </div>
      </header>

      <section className="mt-6 border-b pb-5">
        <h2 className="text-xl font-semibold">{user.fullName}</h2>
        <p className="mt-1 text-sm text-[#5b6472]">Account ID: {user.id}</p>
        <dl className="mt-5 grid grid-cols-2 gap-x-8 gap-y-5">
          <ReportField label="Role" value={user.role.toUpperCase()} />
          <ReportField
            label="Account status"
            value={isUserSuspended(user) ? "Suspended" : "Active"}
          />
          {isUserSuspended(user) && (
            <ReportField
              label="Suspension reason"
              value={user.suspensionReason?.trim() || "Not available"}
            />
          )}
          <ReportField label="Email" value={user.email} />
          <ReportField label="Phone" value={user.phone || "Not provided"} />
          <ReportField
            label="Location"
            value={user.location || "Not provided"}
          />
          <ReportField
            label="Account verification"
            value={user.isVerified ? "Verified" : "Not verified"}
          />
          {isVendor && (
            <ReportField label="Vendor KYC" value={getVendorKycLabel(user)} />
          )}
        </dl>
      </section>

      <section className="mt-6 border-b pb-5">
        <h2 className="text-base font-semibold">Platform activity</h2>
        <dl className="mt-4 grid grid-cols-2 gap-x-8 gap-y-5">
          <ReportField
            label="Joined platform"
            value={formatAdminDate(user.createdAt)}
          />
          <ReportField
            label="Last login"
            value={user.lastLogin ? formatAdminDate(user.lastLogin) : "Never"}
          />
          <ReportField
            label="Last profile update"
            value={
              user.updatedAt ? formatAdminDate(user.updatedAt) : "Not available"
            }
          />
        </dl>
      </section>

      {isVendor && (
        <section className="mt-6">
          <h2 className="text-base font-semibold">Available properties</h2>
          {propertiesUnavailable ? (
            <p className="mt-3 text-sm text-[#5b6472]">
              Property data could not be loaded for this report.
            </p>
          ) : properties.length === 0 ? (
            <p className="mt-3 text-sm text-[#5b6472]">
              No available properties found.
            </p>
          ) : (
            <>
              <p className="mt-1 text-sm text-[#5b6472]">
                {properties.length} available{" "}
                {properties.length === 1 ? "listing" : "listings"}
              </p>
              <table className="mt-4 w-full border-collapse text-left text-sm">
                <thead>
                  <tr className="border-b bg-[#eff4ff]">
                    <th scope="col" className="px-3 py-2 font-semibold">
                      Property
                    </th>
                    <th scope="col" className="px-3 py-2 font-semibold">
                      Location
                    </th>
                    <th
                      scope="col"
                      className="px-3 py-2 text-right font-semibold"
                    >
                      Price
                    </th>
                  </tr>
                </thead>
                <tbody>
                  {properties.map((property) => (
                    <tr key={property.id} className="border-b align-top">
                      <td className="px-3 py-2">{property.title}</td>
                      <td className="px-3 py-2">
                        {[property.location.city, property.location.state]
                          .filter(Boolean)
                          .join(", ") || "Not provided"}
                      </td>
                      <td className="px-3 py-2 text-right whitespace-nowrap">
                        {new Intl.NumberFormat("en-NG", {
                          style: "currency",
                          currency: property.currency,
                          maximumFractionDigits: 0,
                        }).format(property.price)}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </>
          )}
        </section>
      )}

      <footer className="mt-10 border-t pt-3 text-xs text-[#5b6472]">
        PropertyArk • Administrative account report
      </footer>
    </article>
  );
}
