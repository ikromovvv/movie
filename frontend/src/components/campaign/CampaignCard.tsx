import { Link } from "react-router-dom";

import ProgressBar from "../ui/ProgressBar";
import type { Campaign } from "../../types";
import { formatMoney } from "../../utils/format";

export default function CampaignCard({ campaign }: { campaign: Campaign }) {
  return (
    <Link to={`/c/${campaign.slug}`} className="card group flex flex-col overflow-hidden transition-colors hover:border-primary/40">
      <div className="aspect-[16/10] w-full overflow-hidden bg-surface">
        {campaign.image ? (
          <img src={campaign.image} alt={campaign.title} className="h-full w-full object-cover transition-transform duration-300 group-hover:scale-105" />
        ) : (
          <div className="flex h-full w-full items-center justify-center text-text-muted">Online Kapilka</div>
        )}
      </div>
      <div className="flex flex-1 flex-col gap-3 p-4">
        <h3 className="line-clamp-2 font-medium">{campaign.title}</h3>
        <div>
          <ProgressBar progress={campaign.progress} />
          <div className="mt-2 flex items-center justify-between text-xs text-text-secondary">
            <span className="font-medium text-text-primary">{formatMoney(campaign.collected_amount, campaign.currency)}</span>
            <span>{formatMoney(campaign.goal_amount, campaign.currency)} dan</span>
          </div>
        </div>
      </div>
    </Link>
  );
}
