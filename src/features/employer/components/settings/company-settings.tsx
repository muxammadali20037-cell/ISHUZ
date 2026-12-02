"use client";

import { useEffect, useState } from "react";
import { useT } from "@/lib/i18n/client";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { PageHeader } from "@/components/ui/misc";
import type { CompanyInviteRow, CompanyMemberRole, CompanyRow, EmployerProfileRow, MemberRow, VerificationRequestRow } from "../../types";
import type { ReferenceLists } from "../ref-types";
import { CompanyInfoTab } from "./company-info-tab";
import { MembersTab } from "./members-tab";
import { VerificationTab } from "./verification-tab";

type TabKey = "info" | "members" | "verification";
const TABS: TabKey[] = ["info", "members", "verification"];

function tabFromHash(): TabKey | null {
  const h = window.location.hash.replace("#", "");
  return (TABS as string[]).includes(h) ? (h as TabKey) : null;
}

/** /company/settings (kompaniya bor): Ma'lumotlar / A'zolar / Tasdiqlash. #verification hash → tab */
export function CompanySettings({
  userId,
  company,
  profile,
  myRole,
  members,
  invites,
  requests,
  refs,
  verificationOn,
}: {
  userId: string;
  company: CompanyRow;
  /** ish beruvchi profili: tasdiqlash holati va STIR shu yerda (RPC uni yangilaydi) */
  profile: EmployerProfileRow;
  myRole: CompanyMemberRole | null;
  members: MemberRow[];
  invites: CompanyInviteRow[];
  requests: VerificationRequestRow[];
  refs: ReferenceLists;
  /** ish beruvchini tasdiqlash yoqilganmi (admin sozlamasi) */
  verificationOn: boolean;
}) {
  const { t } = useT();
  const [tab, setTab] = useState<TabKey>("info");
  // tasdiqlash o'chiq (ega, 2026-12-01) — tab yo'q; avval yuborilgan so'rov yoki holat bo'lsa — ko'rinadi
  const showVerification =
    verificationOn || requests.length > 0 || company.verification_status !== "unverified" || profile.verification_status !== "unverified";
  const isAdmin = myRole === "owner" || myRole === "admin";

  useEffect(() => {
    const apply = () => {
      const next = tabFromHash();
      if (next && (next !== "verification" || showVerification)) setTab(next);
    };
    apply();
    window.addEventListener("hashchange", apply);
    return () => window.removeEventListener("hashchange", apply);
  }, [showVerification]);

  return (
    <div className="container-narrow py-6">
      <PageHeader title={t("employer.settings.title")} subtitle={company.name} backHref="/employer" />
      <Tabs
        value={tab}
        onValueChange={(v) => {
          setTab(v as TabKey);
          window.history.replaceState(null, "", `#${v}`);
        }}
      >
        <TabsList>
          <TabsTrigger value="info">{t("employer.settings.tab_info")}</TabsTrigger>
          <TabsTrigger value="members">{t("employer.settings.tab_members")}</TabsTrigger>
          {showVerification ? <TabsTrigger value="verification">{t("employer.settings.tab_verification")}</TabsTrigger> : null}
        </TabsList>
        <TabsContent value="info">
          <CompanyInfoTab company={company} myRole={myRole} refs={refs} />
        </TabsContent>
        <TabsContent value="members">
          <MembersTab companyId={company.id} userId={userId} myRole={myRole} members={members} invites={invites} />
        </TabsContent>
        {showVerification ? (
          <TabsContent value="verification">
            <VerificationTab
              userId={userId}
              isCompany
              status={company.verification_status === "verified" ? "verified" : profile.verification_status}
              requests={requests}
              canSubmit={isAdmin}
              needsId={profile.employer_type === "company" || profile.employer_type === "government"}
              initialId={profile.identity_number ?? company.tin ?? null}
            />
          </TabsContent>
        ) : null}
      </Tabs>
    </div>
  );
}
