import { Badge } from "@/components/ui/badge";
import type { ProfessionalServiceWorkflowStatus } from "@/features/professional-services/hooks/use-professional-service-local-status";

export function ProfessionalServiceStatusBadge({
  status,
}: {
  status: ProfessionalServiceWorkflowStatus;
}) {
  return (
    <Badge variant={status === "COMPLETED" ? "success" : "secondary"}>
      {status === "COMPLETED" ? "Completed" : "Pending"}
    </Badge>
  );
}
