import { Link } from "react-router";
import { FileUp } from "lucide-react";
import { Button } from "../ui/button";
import {
  EmptyStateCard,
  PatientPageHero,
  PatientPortalPage,
  portalPrimaryButtonClass,
} from "./PortalTheme";

type Props = {
  title: string;
  description: string;
};

export default function LabReportsRequiredPlaceholder({ title, description }: Props) {
  return (
    <PatientPortalPage>
      <PatientPageHero title={title} description={description} />
      <EmptyStateCard
        icon={FileUp}
        title="Add your first lab report"
        description="Upload a recent report to see how this section relates to your results."
        action={
          <Button asChild className={portalPrimaryButtonClass}>
            <Link to="/patient#upload"><FileUp /> Upload report</Link>
          </Button>
        }
      />
    </PatientPortalPage>
  );
}
