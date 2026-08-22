import { useCallback, useEffect, useState } from "react";
import { useParams } from "react-router-dom";

import CommentSection from "../components/campaign/CommentSection";
import DonorList from "../components/campaign/DonorList";
import ShareRow from "../components/campaign/ShareRow";
import DonateModal from "../components/payment/DonateModal";
import ProgressBar from "../components/ui/ProgressBar";
import { useCampaignSocket } from "../hooks/useCampaignSocket";
import { useDocumentMeta } from "../hooks/useDocumentMeta";
import { getCampaign, getCampaignComments, getCampaignDonations } from "../services/campaigns";
import type { Campaign as CampaignType, Comment, Donation } from "../types";
import { daysLeft, formatMoney } from "../utils/format";

export default function Campaign() {
  const { slug } = useParams<{ slug: string }>();
  const [campaign, setCampaign] = useState<CampaignType | null>(null);
  const [donations, setDonations] = useState<Donation[]>([]);
  const [comments, setComments] = useState<Comment[]>([]);
  const [modalOpen, setModalOpen] = useState(false);
  const [loading, setLoading] = useState(true);

  const load = useCallback(async () => {
    if (!slug) return;
    setLoading(true);
    try {
      const c = await getCampaign(slug);
      setCampaign(c);
      const [d, cm] = await Promise.all([
        getCampaignDonations(c.id).catch(() => []),
        getCampaignComments(c.id).catch(() => []),
      ]);
      setDonations(d);
      setComments(cm);
    } finally {
      setLoading(false);
    }
  }, [slug]);

  useEffect(() => {
    load();
  }, [load]);

  useCampaignSocket(campaign?.id, (event) => {
    setCampaign((prev) =>
      prev
        ? { ...prev, collected_amount: event.collected_amount, progress: event.progress, donors_count: event.donors_count }
        : prev
    );
    setDonations((prev) => [
      {
        id: Date.now(),
        amount: event.donation.amount,
        currency: event.donation.currency as CampaignType["currency"],
        display_name: event.donation.display_name,
        is_anonymous: event.donation.display_name === "Anonim",
        message: event.donation.message,
        status: "paid",
        created_at: new Date().toISOString(),
      },
      ...prev,
    ]);
  });

  useDocumentMeta({
    title: campaign ? `${campaign.title} — Online Kapilka` : "Online Kapilka",
    description: campaign?.description,
    image: campaign?.image,
  });

  if (loading) return <div className="py-20 text-center text-text-muted">Yuklanmoqda...</div>;
  if (!campaign) return <div className="py-20 text-center text-text-muted">Kapilka topilmadi.</div>;

  const shareUrl = `${window.location.origin}/c/${campaign.slug}`;
  const remaining = daysLeft(campaign.deadline);
  const closed = campaign.status !== "active" || campaign.is_expired;

  return (
    <div className="mx-auto max-w-3xl px-4 py-6 sm:px-6">
      <div className="mb-6 aspect-[16/9] w-full overflow-hidden rounded-2xl bg-surface">
        {campaign.image ? (
          <img src={campaign.image} alt={campaign.title} className="h-full w-full object-cover" />
        ) : (
          <div className="flex h-full w-full items-center justify-center text-text-muted">Online Kapilka</div>
        )}
      </div>

      <h1 className="mb-2 text-2xl font-semibold">{campaign.title}</h1>
      <p className="mb-6 whitespace-pre-line text-text-secondary">{campaign.description}</p>

      <div className="card mb-6 p-5">
        {campaign.show_collected_amount !== false && (
          <>
            <div className="mb-2 flex items-end justify-between">
              <span className="text-2xl font-semibold">{formatMoney(campaign.collected_amount, campaign.currency)}</span>
              <span className="text-sm text-text-secondary">{formatMoney(campaign.goal_amount, campaign.currency)} dan</span>
            </div>
            <ProgressBar progress={campaign.progress} className="mb-3" />
          </>
        )}
        <div className="flex items-center justify-between text-sm text-text-secondary">
          <span>{campaign.donors_count} xayriyachi</span>
          {remaining !== null && <span>{remaining} kun qoldi</span>}
        </div>

        {closed ? (
          <div className="mt-4 rounded-xl border border-border bg-surface p-3 text-center text-sm text-text-secondary">
            {campaign.status === "completed"
              ? "Ushbu kapilka maqsadiga yetdi va yakunlandi."
              : campaign.is_expired || campaign.status === "expired"
                ? "Ushbu kapilka muddati tugadi."
                : "Ushbu kapilka hozircha xayr-ehson qabul qilmayapti."}
          </div>
        ) : (
          <button className="btn-primary mt-4 w-full" onClick={() => setModalOpen(true)}>
            Pul qo'shish
          </button>
        )}
      </div>

      <div className="mb-6">
        <ShareRow url={shareUrl} title={campaign.title} />
      </div>

      {campaign.show_donors !== false && (
        <div className="card mb-6 p-5">
          <h3 className="mb-2 font-medium">Xayriyachilar</h3>
          <DonorList donations={donations} />
        </div>
      )}

      <div className="card p-5">
        <CommentSection campaignId={campaign.id} allowComments={campaign.allow_comments ?? true} initialComments={comments} />
      </div>

      <DonateModal
        campaign={campaign}
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        onSuccess={() => getCampaignDonations(campaign.id).then(setDonations)}
      />
    </div>
  );
}
