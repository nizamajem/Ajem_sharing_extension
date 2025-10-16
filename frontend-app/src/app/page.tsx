'use client';

import { FormEvent, useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Sidebar, type SidebarSection } from '../components/Sidebar';
import { SectionCard } from '../components/SectionCard';
import { SectionNote } from '../components/SectionNote';
import { Timeline, type TimelineEntry } from '../components/Timeline';
import { ApiClient } from '../utils/apiClient';
import { statusClass } from '../utils/ui';

type Variant = 'idle' | 'success' | 'error';

interface Status {
  message: string;
  variant: Variant;
}

interface OrganizationSummary {
  id: string;
  name: string;
  createdAt?: string;
  subscription?: {
    plan?: string;
    seatsCount?: number;
    status?: string;
    nextBillingDate?: string | null;
  } | null;
  seatStats?: {
    total?: number;
    assigned?: number;
    available?: number;
    suspended?: number;
  } | null;
  memberStats?: {
    total?: number;
    active?: number;
    pending?: number;
    waitlisted?: number;
    suspended?: number;
  } | null;
}

interface MemberRow {
  id: string;
  email: string;
  name?: string | null;
  role?: string;
  status?: string;
  joinedAt?: string;
}

interface PlanOption {
  id: 'trial' | 'starter' | 'team';
  label: string;
  priceLabel: string;
  description: string;
  seats: number;
}

interface DummyCookiePreset {
  id: string;
  label: string;
  description: string;
  value: string;
}

interface ExtensionUserProfile {
  id: string;
  persona: string;
  email: string;
  password: string;
  cookies: string;
  organizationId: string;
  description?: string;
  usageHint?: string;
}

const INITIAL_STATUS: Status = { message: '', variant: 'idle' };
const DEFAULT_BASE_URL = process.env.NEXT_PUBLIC_API_BASE_URL ?? 'http://localhost:3000';
const randomId = () => Math.random().toString(36).slice(2, 11);

const PLAN_OPTIONS: PlanOption[] = [
  { id: 'trial', label: 'Trial', priceLabel: 'Rp 0', description: 'Eksplorasi awal dengan 3 kursi.', seats: 3 },
  { id: 'starter', label: 'Starter', priceLabel: 'Rp 4.900', description: 'Paket tim kecil dengan 3 kursi aktif.', seats: 3 },
  { id: 'team', label: 'Team', priceLabel: 'Rp 12.900', description: 'Perluas hingga 10 kursi untuk organisasi berkembang.', seats: 10 },
];

const DUMMY_COOKIE_PRESETS: DummyCookiePreset[] = [
  {
    id: 'owner-success',
    label: 'Owner session (success)',
    description: 'Token demo untuk meniru owner yang sudah login.',
    value:
      'sa_session=owner-demo-token; Max-Age=900; Path=/; Domain=.family-sharing.local; Secure; SameSite=None; HttpOnly',
  },
  {
    id: 'member-waitlist',
    label: 'Member waitlisted',
    description: 'Token demo untuk member yang masih menunggu kursi.',
    value:
      'sa_session=member-waitlisted-token; Max-Age=900; Path=/; Domain=.family-sharing.local; Secure; SameSite=None; HttpOnly',
  },
];

const EXTENSION_PROFILE_TEMPLATES: Array<
  {
    id: ExtensionUserProfile['id'];
    persona: ExtensionUserProfile['persona'];
    description?: string;
    usageHint?: string;
  } & {
    defaults: Pick<ExtensionUserProfile, 'email' | 'password' | 'cookies' | 'organizationId'>;
  }
> = [
  {
    id: 'owner-pro-access',
    persona: 'Owner Pro Access',
    description: 'Gunakan kombinasi ini untuk mensimulasikan owner yang langsung unlock Pro di extension.',
    usageHint: 'Pakai buat login pertama dan jalankan OAuth mock.',
    defaults: {
      email: 'owner.pro@ajem-sharing.dev',
      password: 'OwnerPro!234',
      cookies:
        'sa_session=owner-pro-access-token; Max-Age=1200; Path=/; Domain=.family-sharing.local; Secure; SameSite=None; HttpOnly',
      organizationId: 'org-pro-access-001',
    },
  },
  {
    id: 'member-seat-ready',
    persona: 'Member Seat Ready',
    description: 'Member yang sudah punya kursi aktif, cocok buat test request seat sukses.',
    usageHint: 'Isi field extension lalu lanjutkan request seat.',
    defaults: {
      email: 'member.ready@ajem-sharing.dev',
      password: 'MemberSeat#890',
      cookies:
        'sa_session=member-seat-ready-token; Max-Age=900; Path=/; Domain=.family-sharing.local; Secure; SameSite=None; HttpOnly',
      organizationId: 'org-pro-access-001',
    },
  },
  {
    id: 'member-waitlist-explorer',
    persona: 'Member Waitlist Explorer',
    description: 'Member contoh yang bakal masuk waitlist saat kursi penuh.',
    usageHint: 'Gunakan buat ngecek flow gagal/menunggu seat.',
    defaults: {
      email: 'member.waitlist@ajem-sharing.dev',
      password: 'Waitlist@2024',
      cookies:
        'sa_session=member-waitlist-demo-token; Max-Age=900; Path=/; Domain=.family-sharing.local; Secure; SameSite=None; HttpOnly',
      organizationId: 'org-pro-access-001',
    },
  },
];

const getErrorMessage = (error: unknown) => {
  if (error instanceof Error) return error.message;
  if (error && typeof error === 'object' && 'message' in error) {
    return String((error as Record<string, unknown>).message);
  }
  return 'Unexpected error occurred.';
};

const SECTION_SEQUENCE: SidebarSection[] = [
  'configuration',
  'owner-setup',
  'organization-launch',
  'member-onboarding',
  'user-presets',
  'seat-access',
  'activity-log',
];

export default function Home() {
  const [theme, setTheme] = useState<'light' | 'dark'>('light');
  const [baseUrl, setBaseUrl] = useState(DEFAULT_BASE_URL);
  const [activeSection, setActiveSection] = useState<SidebarSection>('configuration');

  const [configStatus, setConfigStatus] = useState<Status>(INITIAL_STATUS);
  const [ownerStatus, setOwnerStatus] = useState<Status>(INITIAL_STATUS);
  const [orgStatus, setOrgStatus] = useState<Status>(INITIAL_STATUS);
  const [memberStatus, setMemberStatus] = useState<Status>(INITIAL_STATUS);
  const [billingStatus, setBillingStatus] = useState<Status>(INITIAL_STATUS);
  const [ephemeralStatus, setEphemeralStatus] = useState<Status>(INITIAL_STATUS);
  const [cookieStatus, setCookieStatus] = useState<Status>(INITIAL_STATUS);
  const [credentialPresetStatus, setCredentialPresetStatus] = useState<Status>(INITIAL_STATUS);

  const [ownerEmail, setOwnerEmail] = useState('owner@example.com');
  const [ownerName, setOwnerName] = useState('Owner');
  const [ownerId, setOwnerId] = useState<string | null>(null);
  const [ownerToken, setOwnerToken] = useState<string | null>(null);

  const [orgName, setOrgName] = useState('Acme Premium');
  const [seatCount, setSeatCount] = useState(3);
  const [inviteEmail, setInviteEmail] = useState('member@example.com');
  const [orgId, setOrgId] = useState<string | null>(null);
  const [inviteToken, setInviteToken] = useState<string | null>(null);

  const [memberEmail, setMemberEmail] = useState('member@example.com');
  const [memberNameInput, setMemberNameInput] = useState('Member');
  const [memberToken, setMemberToken] = useState<string | null>(null);

  const [ephemeralToken, setEphemeralToken] = useState<string | null>(null);

  const [organizations, setOrganizations] = useState<OrganizationSummary[]>([]);
  const [members, setMembers] = useState<MemberRow[]>([]);
  const [membersOrgId, setMembersOrgId] = useState<string | null>(null);

  const [timeline, setTimeline] = useState<TimelineEntry[]>([]);
  const [customCookieValue, setCustomCookieValue] = useState(
    'sa_session=my-custom-token; Max-Age=900; Path=/; Domain=.family-sharing.local; Secure; SameSite=None; HttpOnly',
  );
  const [lastCookieApplied, setLastCookieApplied] = useState(
    'sa_session=my-custom-token; Max-Age=900; Path=/; Domain=.family-sharing.local; Secure; SameSite=None; HttpOnly',
  );
  const [extensionProfiles, setExtensionProfiles] = useState<ExtensionUserProfile[]>(() =>
    EXTENSION_PROFILE_TEMPLATES.map((template) => ({
      id: template.id,
      persona: template.persona,
      description: template.description,
      usageHint: template.usageHint,
      email: template.defaults.email,
      password: template.defaults.password,
      cookies: template.defaults.cookies,
      organizationId: template.defaults.organizationId,
    })),
  );
  const [copiedProfileId, setCopiedProfileId] = useState<string | null>(null);
  const copyResetTimeout = useRef<number | null>(null);

  useEffect(() => {
    if (typeof window === 'undefined') return;
    const storedBase = window.localStorage.getItem('shared-access-base-url');
    const storedTheme = window.localStorage.getItem('shared-access-theme') as 'light' | 'dark' | null;
    if (storedBase) setBaseUrl(storedBase);
    if (storedTheme) {
      setTheme(storedTheme);
      document.body.dataset.theme = storedTheme;
    } else {
      document.body.dataset.theme = 'light';
    }
  }, []);

  useEffect(() => {
    document.body.dataset.theme = theme;
    if (typeof window !== 'undefined') {
      window.localStorage.setItem('shared-access-theme', theme);
    }
  }, [theme]);

  useEffect(() => {
    if (typeof window === 'undefined') return;
    const { hash } = window.location;
    if (hash) {
      const target = hash.replace('#', '') as SidebarSection;
      if (SECTION_SEQUENCE.includes(target)) {
        setActiveSection(target);
        window.setTimeout(() => {
          window.scrollTo({ top: 0, behavior: 'smooth' });
        }, 120);
      }
    }
  }, []);

  useEffect(() => {
    return () => {
      if (copyResetTimeout.current !== null && typeof window !== 'undefined') {
        window.clearTimeout(copyResetTimeout.current);
      }
    };
  }, []);

  const addTimeline = useCallback((title: string, detail: string | undefined, variant: Variant) => {
    setTimeline((prev) => [
      { id: randomId(), title, detail, variant, time: new Date().toLocaleTimeString() },
      ...prev,
    ]);
  }, []);

  const callApi = useCallback(
    async (path: string, init: RequestInit = {}, token?: string | null) => {
      const client = new ApiClient({ baseUrl, token: token ?? undefined });
      return client.request(path, init);
    },
    [baseUrl],
  );

  const fetchOrganizations = useCallback(async () => {
    if (!ownerToken) return;
    try {
      const result = await callApi('/orgs', { method: 'GET' }, ownerToken);
      const list = (result as OrganizationSummary[]) ?? [];
      setOrganizations(list);
      setOrgId((current) => current ?? (list[0]?.id ?? null));
      setMembersOrgId((current) => current ?? (list[0]?.id ?? null));
    } catch (error) {
      const message = getErrorMessage(error);
      addTimeline('Load organisations failed', message, 'error');
    }
  }, [ownerToken, callApi, addTimeline]);

  const fetchMembers = useCallback(
    async (targetOrgId: string) => {
      if (!ownerToken || !targetOrgId) return;
      try {
        const result = await callApi(`/orgs/${targetOrgId}/members`, { method: 'GET' }, ownerToken);
        setMembers((result as MemberRow[]) ?? []);
      } catch (error) {
        const message = getErrorMessage(error);
        addTimeline('Load members failed', message, 'error');
      }
    },
    [ownerToken, callApi, addTimeline],
  );

  useEffect(() => {
    if (!ownerToken) {
      setOrganizations([]);
      setMembers([]);
      setMembersOrgId(null);
      return;
    }
    void fetchOrganizations();
  }, [ownerToken, fetchOrganizations]);

  useEffect(() => {
    if (!ownerToken || !membersOrgId) return;
    void fetchMembers(membersOrgId);
  }, [ownerToken, membersOrgId, fetchMembers]);

  const handleConfig = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (typeof window !== 'undefined') {
      window.localStorage.setItem('shared-access-base-url', baseUrl);
    }
    try {
      await callApi('/health', { method: 'GET' });
      setConfigStatus({ message: 'Backend reachable.', variant: 'success' });
      addTimeline('Backend configured', baseUrl, 'success');
    } catch (error) {
      const message = getErrorMessage(error);
      setConfigStatus({ message, variant: 'error' });
      addTimeline('Backend ping failed', message, 'error');
    }
  };

  const handleOwnerRegister = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    try {
      const result = await callApi('/auth/register', {
        method: 'POST',
        body: JSON.stringify({ email: ownerEmail, name: ownerName }),
      });
      const user = (result as { user?: { id?: string } })?.user;
      setOwnerId(user?.id ?? null);
      setOwnerStatus({ message: 'Owner registered.', variant: 'success' });
      addTimeline('Owner registered', JSON.stringify(user ?? result, null, 2), 'success');
    } catch (error) {
      const message = getErrorMessage(error);
      setOwnerStatus({ message, variant: 'error' });
      addTimeline('Owner registration failed', message, 'error');
    }
  };

  const handleOwnerLogin = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    try {
      const result = await callApi('/auth/login', {
        method: 'POST',
        body: JSON.stringify({ email: ownerEmail }),
      });
      const token = (result as { accessToken?: string }).accessToken ?? null;
      setOwnerToken(token);
      setOwnerStatus({ message: 'Owner logged in.', variant: 'success' });
      addTimeline('Owner login', 'JWT issued', 'success');
    } catch (error) {
      const message = getErrorMessage(error);
      setOwnerStatus({ message, variant: 'error' });
      addTimeline('Owner login failed', message, 'error');
    }
  };

  const handleOrgCreate = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (!ownerToken) {
      setOrgStatus({ message: 'Login owner first.', variant: 'error' });
      return;
    }
    try {
      const result = await callApi('/orgs', {
        method: 'POST',
        body: JSON.stringify({ name: orgName }),
      }, ownerToken);
      setOrgId((result as { id?: string }).id ?? null);
      setOrgStatus({ message: 'Organisation created.', variant: 'success' });
      addTimeline('Organisation created', JSON.stringify(result, null, 2), 'success');
      await fetchOrganizations();
    } catch (error) {
      const message = getErrorMessage(error);
      setOrgStatus({ message, variant: 'error' });
      addTimeline('Organisation creation failed', message, 'error');
    }
  };

  const handleSeatProvision = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (!ownerToken || !orgId) {
      setOrgStatus({ message: 'Organisation context missing.', variant: 'error' });
      return;
    }
    try {
      await callApi(`/orgs/${orgId}/seats`, {
        method: 'POST',
        body: JSON.stringify({ num: seatCount }),
      }, ownerToken);
      setOrgStatus({ message: `Provisioned ${seatCount} seats.`, variant: 'success' });
      addTimeline('Seats provisioned', `${seatCount} seats added`, 'success');
      await fetchOrganizations();
    } catch (error) {
      const message = getErrorMessage(error);
      setOrgStatus({ message, variant: 'error' });
      addTimeline('Seat provisioning failed', message, 'error');
    }
  };

  const handleInvite = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (!ownerToken || !orgId) {
      setOrgStatus({ message: 'Organisation context missing.', variant: 'error' });
      return;
    }
    try {
      const result = await callApi(`/orgs/${orgId}/invites`, {
        method: 'POST',
        body: JSON.stringify({ email: inviteEmail }),
      }, ownerToken);
      setInviteToken((result as { token?: string }).token ?? null);
      setOrgStatus({ message: 'Invite created.', variant: 'success' });
      addTimeline('Invite created', JSON.stringify(result, null, 2), 'success');
    } catch (error) {
      const message = getErrorMessage(error);
      setOrgStatus({ message, variant: 'error' });
      addTimeline('Invite creation failed', message, 'error');
    }
  };

  const handleCheckout = async (planId: PlanOption['id']) => {
    if (!ownerToken || !orgId) {
      setBillingStatus({ message: 'Pastikan owner sudah login dan organisasi tersedia.', variant: 'error' });
      return;
    }
    try {
      setBillingStatus(INITIAL_STATUS);
      const result = await callApi('/billing/checkout', {
        method: 'POST',
        body: JSON.stringify({ orgId, planId }),
      }, ownerToken);
      const checkout = result as { checkoutUrl?: string; sessionId?: string } | undefined;
      setBillingStatus({
        message: 'Checkout siap. Selesaikan pembayaran di tab baru, lalu klik refresh overview.',
        variant: 'success',
      });
      addTimeline('Checkout session created', JSON.stringify(result, null, 2), 'success');
      if (checkout?.checkoutUrl && typeof window !== 'undefined') {
        window.open(checkout.checkoutUrl, '_blank', 'noopener,noreferrer');
      }
      await fetchOrganizations();
    } catch (error) {
      const message = getErrorMessage(error);
      setBillingStatus({ message, variant: 'error' });
      addTimeline('Checkout failed', message, 'error');
    }
  };

  const themeLabel = useMemo(
    () => (theme === 'light' ? 'Switch to dark mode' : 'Switch to light mode'),
    [theme],
  );

  const selectedOrg = useMemo(() => {
    if (membersOrgId) {
      return organizations.find((org) => org.id === membersOrgId) ?? null;
    }
    if (orgId) {
      return organizations.find((org) => org.id === orgId) ?? null;
    }
    return organizations[0] ?? null;
  }, [organizations, membersOrgId, orgId]);

  const handleThemeToggle = useCallback(() => {
    setTheme((prev) => (prev === 'light' ? 'dark' : 'light'));
  }, []);

  const handleClearTimeline = useCallback(() => {
    setTimeline([]);
  }, []);

  const applyCookieValue = useCallback(
    (value: string) => {
      if (typeof document === 'undefined') {
        setCookieStatus({ message: 'Cookie operations require a browser context.', variant: 'error' });
        return;
      }
      document.cookie = value;
      setCookieStatus({ message: 'Cookie applied to document.', variant: 'success' });
      addTimeline('Cookie applied', value, 'success');
      setLastCookieApplied(value);
    },
    [addTimeline, baseUrl],
  );

  const handlePresetFieldChange = useCallback(
    (
      profileId: ExtensionUserProfile['id'],
      field: keyof Pick<ExtensionUserProfile, 'email' | 'password' | 'cookies' | 'organizationId'>,
      value: string,
    ) => {
      setExtensionProfiles((previous) =>
        previous.map((profile) => (profile.id === profileId ? { ...profile, [field]: value } : profile)),
      );
    },
    [],
  );

  const handleSyncExtensionProfiles = useCallback(() => {
    const resolvedOrgId =
      orgId ??
      membersOrgId ??
      organizations[0]?.id ??
      EXTENSION_PROFILE_TEMPLATES[0]?.defaults.organizationId ??
      'Belum ada organisasi';
    const cookieSource = lastCookieApplied || customCookieValue;

    setExtensionProfiles((previous) =>
      previous.map((profile) => {
        switch (profile.id) {
          case 'owner-pro-access':
            return {
              ...profile,
              email: ownerEmail,
              cookies: cookieSource || profile.cookies,
              organizationId: resolvedOrgId,
              description: ownerToken
                ? 'Owner JWT tersedia. Gunakan untuk trigger OAuth/seat flow.'
                : 'Selesaikan login owner dulu supaya JWT tersedia.',
              usageHint: `Backend: ${baseUrl}`,
            };
          case 'member-seat-ready':
            return {
              ...profile,
              email: memberEmail,
              cookies: cookieSource || profile.cookies,
              organizationId: resolvedOrgId,
              description: memberToken ? 'Member JWT sudah siap dipakai.' : 'Login member dulu untuk mendapatkan JWT.',
              usageHint: inviteToken ? `Invite token: ${inviteToken}` : profile.usageHint,
            };
          case 'member-waitlist-explorer':
            return {
              ...profile,
              email: inviteEmail || profile.email,
              cookies: cookieSource || profile.cookies,
              organizationId: resolvedOrgId,
              description:
                selectedOrg?.seatStats?.available && (selectedOrg.seatStats.available ?? 0) === 0
                  ? 'Organisasi penuh — siap memicu waitlist.'
                  : 'Kurangi ketersediaan seat supaya alur waitlist muncul.',
              usageHint: 'Gunakan email invite untuk menguji skenario waitlist.',
            };
          default:
            return profile;
        }
      }),
    );

    const message = 'Preset extension diperbarui dari data terbaru.';
    setCredentialPresetStatus({ message, variant: 'success' });
    setCopiedProfileId(null);
    addTimeline('Extension presets synced', message, 'success');
  }, [
    orgId,
    membersOrgId,
    organizations,
    lastCookieApplied,
    customCookieValue,
    ownerEmail,
    ownerToken,
    baseUrl,
    memberEmail,
    memberToken,
    inviteToken,
    inviteEmail,
    selectedOrg,
    addTimeline,
  ]);

  const handleResetExtensionProfiles = useCallback(() => {
    setExtensionProfiles(
      EXTENSION_PROFILE_TEMPLATES.map((template) => ({
        id: template.id,
        persona: template.persona,
        description: template.description,
        usageHint: template.usageHint,
        email: template.defaults.email,
        password: template.defaults.password,
        cookies: template.defaults.cookies,
        organizationId: template.defaults.organizationId,
      })),
    );
    setCopiedProfileId(null);
    const message = 'Preset extension dikembalikan ke nilai default.';
    setCredentialPresetStatus({ message, variant: 'success' });
    addTimeline('Extension presets reset', undefined, 'success');
  }, [addTimeline, setCredentialPresetStatus]);

  const handleCookiePreset = (presetValue: string) => {
    setCustomCookieValue(presetValue);
    applyCookieValue(presetValue);
  };

  const handleCustomCookieSubmit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    applyCookieValue(customCookieValue);
  };

  const handleCopyProfile = useCallback(
    (profile: ExtensionUserProfile) => {
      const content = `Backend URL: ${baseUrl}\nEmail: ${profile.email}\nPassword: ${profile.password}\nCookies: ${profile.cookies}\nOrganization ID: ${profile.organizationId}`;

      const markSuccess = () => {
        setCredentialPresetStatus({ message: `${profile.persona} siap dipaste ke extension.`, variant: 'success' });
        setCopiedProfileId(profile.id);
        addTimeline('Credential preset copied', profile.persona, 'success');
        if (copyResetTimeout.current !== null && typeof window !== 'undefined') {
          window.clearTimeout(copyResetTimeout.current);
        }
        if (typeof window !== 'undefined') {
          copyResetTimeout.current = window.setTimeout(() => {
            setCopiedProfileId((current) => (current === profile.id ? null : current));
          }, 2600);
        }
      };

      const markFailure = (message: string) => {
        setCredentialPresetStatus({ message, variant: 'error' });
        addTimeline('Credential preset copy failed', message, 'error');
      };

      const fallbackCopy = () => {
        if (typeof document === 'undefined') {
          markFailure('Clipboard API tidak tersedia di konteks ini.');
          return;
        }
        const textarea = document.createElement('textarea');
        textarea.value = content;
        textarea.setAttribute('readonly', '');
        textarea.style.position = 'absolute';
        textarea.style.left = '-9999px';
        document.body.appendChild(textarea);
        textarea.select();
        try {
          const ok = document.execCommand('copy');
          if (!ok) {
            throw new Error('Copy command was rejected.');
          }
          markSuccess();
        } catch (error) {
          markFailure(error instanceof Error ? error.message : 'Unable to copy credentials.');
        } finally {
          document.body.removeChild(textarea);
        }
      };

      if (typeof navigator !== 'undefined' && navigator.clipboard?.writeText) {
        navigator.clipboard
          .writeText(content)
          .then(() => {
            markSuccess();
          })
          .catch(() => {
            fallbackCopy();
          });
      } else {
        fallbackCopy();
      }
    },
    [addTimeline],
  );

  const handleSectionSelect = useCallback(
    (section: SidebarSection) => {
      setActiveSection(section);
      if (typeof window !== 'undefined') {
        window.history.replaceState(null, '', `#${section}`);
        window.scrollTo({ top: 0, behavior: 'smooth' });
      }
    },
    [],
  );

  const handleMemberRegister = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    try {
      const result = await callApi('/auth/register', {
        method: 'POST',
        body: JSON.stringify({ email: memberEmail, name: memberNameInput }),
      });
      setMemberStatus({ message: 'Member registered.', variant: 'success' });
      addTimeline('Member registered', JSON.stringify(result, null, 2), 'success');
    } catch (error) {
      const message = getErrorMessage(error);
      setMemberStatus({ message, variant: 'error' });
      addTimeline('Member registration failed', message, 'error');
    }
  };

  const handleMemberLogin = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    try {
      const result = await callApi('/auth/login', {
        method: 'POST',
        body: JSON.stringify({ email: memberEmail }),
      });
      const token = (result as { accessToken?: string }).accessToken ?? null;
      setMemberToken(token);
      setMemberStatus({ message: 'Member logged in.', variant: 'success' });
      addTimeline('Member login', token ? 'Member token issued' : 'Missing token in response', 'success');
    } catch (error) {
      const message = getErrorMessage(error);
      setMemberStatus({ message, variant: 'error' });
      addTimeline('Member login failed', message, 'error');
    }
  };

  const handleMemberJoin = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (!memberToken) {
      setMemberStatus({ message: 'Login member first to obtain a token.', variant: 'error' });
      return;
    }
    if (!inviteToken) {
      setMemberStatus({ message: 'Generate an invite token before joining.', variant: 'error' });
      return;
    }
    if (!orgId) {
      setMemberStatus({ message: 'Organisation context missing.', variant: 'error' });
      return;
    }
    try {
      const result = await callApi(
        `/orgs/${orgId}/join`,
        {
          method: 'POST',
          body: JSON.stringify({ inviteToken }),
        },
        memberToken,
      );
      setMemberStatus({ message: 'Member joined organisation.', variant: 'success' });
      addTimeline('Member joined', JSON.stringify(result, null, 2), 'success');
      await fetchMembers(orgId);
      await fetchOrganizations();
    } catch (error) {
      const message = getErrorMessage(error);
      setMemberStatus({ message, variant: 'error' });
      addTimeline('Member join failed', message, 'error');
    }
  };

  const handleSeatRequest = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (!ephemeralToken) {
      setEphemeralStatus({ message: 'Paste an ephemeral token first.', variant: 'error' });
      return;
    }
    if (!orgId) {
      setEphemeralStatus({ message: 'Organisation context missing.', variant: 'error' });
      return;
    }
    try {
      const result = await callApi(
        `/orgs/${orgId}/seat/request`,
        { method: 'POST' },
        ephemeralToken,
      );
      setEphemeralStatus({ message: 'Seat request submitted.', variant: 'success' });
      addTimeline('Seat request submitted', JSON.stringify(result, null, 2), 'success');
      await fetchOrganizations();
    } catch (error) {
      const message = getErrorMessage(error);
      setEphemeralStatus({ message, variant: 'error' });
      addTimeline('Seat request failed', message, 'error');
    }
  };

  const handleRefreshOverview = useCallback(async () => {
    await fetchOrganizations();
    if (membersOrgId) {
      await fetchMembers(membersOrgId);
    }
    addTimeline('Overview refreshed', undefined, 'success');
  }, [fetchOrganizations, fetchMembers, membersOrgId, addTimeline]);

  const statusMessage = (status: Status) =>
    status.message ? (
      <p className={`text-xs font-semibold ${statusClass(status.variant)}`}>{status.message}</p>
    ) : null;

  return (
    <div className={`min-h-screen ${theme === 'dark' ? 'bg-slate-950 text-slate-100' : 'bg-slate-100 text-slate-900'}`}>
      <div className="mx-auto flex max-w-6xl flex-col gap-6 px-4 py-10 md:flex-row md:px-6">
        <Sidebar
          backendUrl={baseUrl}
          themeLabel={themeLabel}
          onThemeToggle={handleThemeToggle}
          activeSection={activeSection}
          onSectionSelect={handleSectionSelect}
        />
        <div className="flex-1 space-y-6 pb-12">
          <SectionCard
            id="configuration"
            hidden={activeSection !== 'configuration'}
            title="Environment configuration"
            description="Point the console at a running backend and preload the cookies used in the demo flows."
            aside={
              <SectionNote
                label="Pro tip"
                description="Need to mimic the extension quickly? Apply one of the cookie presets before using the pages below."
              />
            }
          >
            <form onSubmit={handleConfig} className="flex flex-col gap-3 sm:flex-row sm:items-end">
              <label className="flex-1 text-sm font-medium text-slate-700">
                Base URL
                <input
                  value={baseUrl}
                  onChange={(event) => setBaseUrl(event.target.value)}
                  className="mt-1 w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm shadow-sm focus:border-sky-400 focus:outline-none focus:ring-2 focus:ring-sky-200"
                  placeholder="http://localhost:3000"
                />
              </label>
              <button
                type="submit"
                className="rounded-xl bg-sky-600 px-4 py-2 text-sm font-semibold text-white shadow-sm transition hover:bg-sky-500"
              >
                Save and ping backend
              </button>
            </form>
            {statusMessage(configStatus)}

            <div className="rounded-2xl border border-slate-200 bg-slate-50 p-4">
              <p className="text-xs font-semibold uppercase tracking-[0.25em] text-slate-400">Cookie presets</p>
              <div className="mt-3 flex flex-wrap gap-2">
                {DUMMY_COOKIE_PRESETS.map((preset) => (
                  <button
                    key={preset.id}
                    type="button"
                    onClick={() => handleCookiePreset(preset.value)}
                    className="rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs font-semibold text-slate-600 transition hover:border-sky-300 hover:text-sky-600"
                  >
                    {preset.label}
                  </button>
                ))}
              </div>
            </div>

            <form onSubmit={handleCustomCookieSubmit} className="flex flex-col gap-3 sm:flex-row sm:items-end">
              <label className="flex-1 text-sm font-medium text-slate-700">
                Custom cookie value
                <textarea
                  value={customCookieValue}
                  onChange={(event) => setCustomCookieValue(event.target.value)}
                  className="mt-1 w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm shadow-sm focus:border-sky-400 focus:outline-none focus:ring-2 focus:ring-sky-200"
                  rows={3}
                />
              </label>
              <button
                type="submit"
                className="rounded-xl border border-slate-300 bg-white px-4 py-2 text-sm font-semibold text-slate-700 shadow-sm transition hover:border-sky-300 hover:text-sky-600"
              >
                Apply cookie
              </button>
            </form>
            {statusMessage(cookieStatus)}
          </SectionCard>

          <SectionCard
            id="owner-setup"
            hidden={activeSection !== 'owner-setup'}
            title="Owner setup"
            description="Register the organisation owner and capture the JWT used for downstream requests."
            aside={
              <SectionNote
                label="Owner tip"
                description="The email is the identifier. Use a throwaway address when you want to replay the flow."
              />
            }
          >
            <form onSubmit={handleOwnerRegister} className="grid gap-3 sm:grid-cols-[2fr,2fr,auto]">
              <label className="text-sm font-medium text-slate-700">
                Owner email
                <input
                  value={ownerEmail}
                  onChange={(event) => setOwnerEmail(event.target.value)}
                  className="mt-1 w-full rounded-xl border border-slate-200 px-3 py-2 text-sm shadow-sm focus:border-sky-400 focus:outline-none focus:ring-2 focus:ring-sky-200"
                  type="email"
                  required
                />
              </label>
              <label className="text-sm font-medium text-slate-700">
                Owner name
                <input
                  value={ownerName}
                  onChange={(event) => setOwnerName(event.target.value)}
                  className="mt-1 w-full rounded-xl border border-slate-200 px-3 py-2 text-sm shadow-sm focus:border-sky-400 focus:outline-none focus:ring-2 focus:ring-sky-200"
                  required
                />
              </label>
              <button
                type="submit"
                className="mt-6 rounded-xl bg-slate-900 px-4 py-2 text-sm font-semibold text-white shadow-sm transition hover:bg-slate-700"
              >
                Register owner
              </button>
            </form>
            {ownerId && (
              <p className="text-xs text-slate-500">
                Owner ID: <span className="font-mono text-[11px] text-slate-600">{ownerId}</span>
              </p>
            )}

            <form onSubmit={handleOwnerLogin} className="flex flex-col gap-3 sm:flex-row sm:items-end">
              <div className="flex-1 rounded-2xl bg-slate-50 px-4 py-3 text-xs text-slate-600">
                <p className="font-semibold">Owner token</p>
                <p className="mt-1 break-all font-mono text-[11px] text-slate-500">
                  {ownerToken ? ownerToken : 'None yet'}
                </p>
              </div>
              <button
                type="submit"
                className="rounded-xl border border-slate-300 bg-white px-4 py-2 text-sm font-semibold text-slate-700 shadow-sm transition hover:border-sky-300 hover:text-sky-600"
              >
                Login owner
              </button>
            </form>
            {statusMessage(ownerStatus)}
          </SectionCard>

          <SectionCard
            id="organization-launch"
            hidden={activeSection !== 'organization-launch'}
            title="Organisation launch"
            description="Create the organisation, provision seats, and deliver invites."
            aside={
              <SectionNote
                label="Remember"
                description="Everything here requires the owner JWT. Make sure the login step succeeded first."
              />
            }
          >
            <form onSubmit={handleOrgCreate} className="flex flex-col gap-3 sm:flex-row sm:items-end">
              <label className="flex-1 text-sm font-medium text-slate-700">
                Organisation name
                <input
                  value={orgName}
                  onChange={(event) => setOrgName(event.target.value)}
                  className="mt-1 w-full rounded-xl border border-slate-200 px-3 py-2 text-sm shadow-sm focus:border-sky-400 focus:outline-none focus:ring-2 focus:ring-sky-200"
                  required
                />
              </label>
              <button
                type="submit"
                className="rounded-xl bg-emerald-600 px-4 py-2 text-sm font-semibold text-white shadow-sm transition hover:bg-emerald-500"
              >
                Create organisation
              </button>
            </form>
            {statusMessage(orgStatus)}

            <form onSubmit={handleSeatProvision} className="flex flex-col gap-3 sm:flex-row sm:items-end">
              <label className="text-sm font-medium text-slate-700">
                Seat count
                <input
                  value={seatCount}
                  onChange={(event) => {
                    const nextValue = Number.parseInt(event.target.value || '0', 10);
                    setSeatCount(Number.isNaN(nextValue) ? 0 : nextValue);
                  }}
                  className="mt-1 w-32 rounded-xl border border-slate-200 px-3 py-2 text-sm shadow-sm focus:border-sky-400 focus:outline-none focus:ring-2 focus:ring-sky-200"
                  type="number"
                  min={1}
                />
              </label>
              <button
                type="submit"
                className="rounded-xl border border-slate-300 bg-white px-4 py-2 text-sm font-semibold text-slate-700 shadow-sm transition hover:border-sky-300 hover:text-sky-600"
              >
                Provision seats
              </button>
            </form>

            <form onSubmit={handleInvite} className="flex flex-col gap-3 sm:flex-row sm:items-end">
              <label className="flex-1 text-sm font-medium text-slate-700">
                Invite email
                <input
                  value={inviteEmail}
                  onChange={(event) => setInviteEmail(event.target.value)}
                  className="mt-1 w-full rounded-xl border border-slate-200 px-3 py-2 text-sm shadow-sm focus:border-sky-400 focus:outline-none focus:ring-2 focus:ring-sky-200"
                  type="email"
                  required
                />
              </label>
              <button
                type="submit"
                className="rounded-xl border border-slate-300 bg-white px-4 py-2 text-sm font-semibold text-slate-700 shadow-sm transition hover:border-sky-300 hover:text-sky-600"
              >
                Create invite
              </button>
            </form>

            {inviteToken && (
              <div className="rounded-2xl bg-slate-50 px-4 py-3 text-xs text-slate-600">
                <p className="font-semibold">Latest invite token</p>
                <p className="mt-1 break-all font-mono text-[11px] text-slate-500">{inviteToken}</p>
              </div>
            )}

            <div className="grid gap-4 md:grid-cols-3">
              {PLAN_OPTIONS.map((plan) => (
                <div key={plan.id} className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm">
                  <p className="text-sm font-semibold text-slate-800">{plan.label}</p>
                  <p className="text-2xl font-extrabold text-slate-900">{plan.priceLabel}</p>
                  <p className="mt-1 text-xs text-slate-500">{plan.description}</p>
                  <p className="mt-3 text-xs text-slate-500">{plan.seats} seats</p>
                  <button
                    type="button"
                    onClick={() => handleCheckout(plan.id)}
                    className="mt-4 w-full rounded-xl bg-sky-600 px-3 py-2 text-sm font-semibold text-white shadow-sm transition hover:bg-sky-500"
                  >
                    Checkout {plan.label}
                  </button>
                </div>
              ))}
            </div>
            {statusMessage(billingStatus)}

            <div className="flex flex-wrap items-center gap-3">
              <button
                type="button"
                onClick={() => {
                  void handleRefreshOverview();
                }}
                className="rounded-xl border border-slate-300 bg-white px-4 py-2 text-sm font-semibold text-slate-700 shadow-sm transition hover:border-sky-300 hover:text-sky-600"
              >
                Refresh overview
              </button>
              <p className="text-xs text-slate-500">
                Current org ID:{' '}
                <span className="font-mono text-[11px] text-slate-600">{orgId ? orgId : 'None yet'}</span>
              </p>
            </div>

            {organizations.length > 0 && (
              <div className="grid gap-4 rounded-2xl border border-slate-200 bg-slate-50 p-4 md:grid-cols-2">
                {organizations.map((organisation) => (
                  <div key={organisation.id} className="rounded-2xl bg-white p-4 shadow-sm">
                    <p className="text-sm font-semibold text-slate-800">{organisation.name}</p>
                    <p className="mt-1 text-xs text-slate-500">ID: {organisation.id}</p>
                    {organisation.subscription?.plan && (
                      <p className="mt-2 text-xs text-slate-500">
                        Plan: <span className="font-semibold text-slate-700">{organisation.subscription.plan}</span>
                      </p>
                    )}
                    {organisation.seatStats && (
                      <div className="mt-2 grid grid-cols-2 gap-2 text-[11px] text-slate-500">
                        <span>Total: {organisation.seatStats.total ?? 0}</span>
                        <span>Assigned: {organisation.seatStats.assigned ?? 0}</span>
                        <span>Available: {organisation.seatStats.available ?? 0}</span>
                        <span>Suspended: {organisation.seatStats.suspended ?? 0}</span>
                      </div>
                    )}
                  </div>
                ))}
              </div>
            )}
          </SectionCard>

          <SectionCard
            id="member-onboarding"
            hidden={activeSection !== 'member-onboarding'}
            title="Member onboarding"
            description="Walk through the member journey from registration to invite redemption."
            aside={
              <SectionNote
                label="Heads up"
                description="Redeeming the invite needs both the invite token and the member JWT."
              />
            }
          >
            <form onSubmit={handleMemberRegister} className="grid gap-3 sm:grid-cols-[2fr,2fr,auto]">
              <label className="text-sm font-medium text-slate-700">
                Member email
                <input
                  value={memberEmail}
                  onChange={(event) => setMemberEmail(event.target.value)}
                  className="mt-1 w-full rounded-xl border border-slate-200 px-3 py-2 text-sm shadow-sm focus:border-sky-400 focus:outline-none focus:ring-2 focus:ring-sky-200"
                  type="email"
                  required
                />
              </label>
              <label className="text-sm font-medium text-slate-700">
                Member name
                <input
                  value={memberNameInput}
                  onChange={(event) => setMemberNameInput(event.target.value)}
                  className="mt-1 w-full rounded-xl border border-slate-200 px-3 py-2 text-sm shadow-sm focus:border-sky-400 focus:outline-none focus:ring-2 focus:ring-sky-200"
                  required
                />
              </label>
              <button
                type="submit"
                className="mt-6 rounded-xl border border-slate-300 bg-white px-4 py-2 text-sm font-semibold text-slate-700 shadow-sm transition hover:border-sky-300 hover:text-sky-600"
              >
                Register member
              </button>
            </form>

            <form onSubmit={handleMemberLogin} className="flex flex-col gap-3 sm:flex-row sm:items-end">
              <div className="flex-1 rounded-2xl bg-slate-50 px-4 py-3 text-xs text-slate-600">
                <p className="font-semibold">Member token</p>
                <p className="mt-1 break-all font-mono text-[11px] text-slate-500">
                  {memberToken ? memberToken : 'None yet'}
                </p>
              </div>
              <button
                type="submit"
                className="rounded-xl border border-slate-300 bg-white px-4 py-2 text-sm font-semibold text-slate-700 shadow-sm transition hover:border-sky-300 hover:text-sky-600"
              >
                Login member
              </button>
            </form>

            <form onSubmit={handleMemberJoin} className="grid gap-3 sm:grid-cols-[1fr,auto]">
              <label className="text-sm font-medium text-slate-700">
                Invite token
                <input
                  value={inviteToken ?? ''}
                  onChange={(event) => setInviteToken(event.target.value)}
                  className="mt-1 w-full rounded-xl border border-slate-200 px-3 py-2 text-sm shadow-sm focus:border-sky-400 focus:outline-none focus:ring-2 focus:ring-sky-200"
                  placeholder="Paste invite token"
                />
              </label>
              <button
                type="submit"
                className="mt-6 rounded-xl bg-sky-600 px-4 py-2 text-sm font-semibold text-white shadow-sm transition hover:bg-sky-500"
              >
                Join organisation
              </button>
            </form>
            {statusMessage(memberStatus)}

            <div className="rounded-2xl border border-slate-200 bg-slate-50 p-4">
              <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                <label className="text-sm font-medium text-slate-700">
                  Organisation members
                  <select
                    value={membersOrgId ?? ''}
                    onChange={(event) => {
                      const value = event.target.value || null;
                      setMembersOrgId(value);
                      if (value) {
                        void fetchMembers(value);
                      } else {
                        setMembers([]);
                      }
                    }}
                    className="mt-1 w-full rounded-xl border border-slate-200 px-3 py-2 text-sm shadow-sm focus:border-sky-400 focus:outline-none focus:ring-2 focus:ring-sky-200"
                  >
                    <option value="">Select organisation</option>
                    {organizations.map((organisation) => (
                      <option key={organisation.id} value={organisation.id}>
                        {organisation.name}
                      </option>
                    ))}
                  </select>
                </label>
                {selectedOrg?.seatStats && (
                  <div className="rounded-xl bg-white px-4 py-3 text-xs text-slate-600 shadow-sm">
                    <p>Total seats: {selectedOrg.seatStats.total ?? 0}</p>
                    <p>Available: {selectedOrg.seatStats.available ?? 0}</p>
                  </div>
                )}
              </div>
              <div className="mt-4 overflow-x-auto">
                <table className="min-w-full divide-y divide-slate-200 text-left text-xs text-slate-600">
                  <thead className="bg-white text-[11px] uppercase tracking-wide text-slate-400">
                    <tr>
                      <th className="px-3 py-2">Email</th>
                      <th className="px-3 py-2">Status</th>
                      <th className="px-3 py-2">Role</th>
                      <th className="px-3 py-2">Joined</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {members.length === 0 ? (
                      <tr>
                        <td colSpan={4} className="px-3 py-4 text-center text-slate-400">
                          No members loaded yet.
                        </td>
                      </tr>
                    ) : (
                      members.map((member) => (
                        <tr key={member.id}>
                          <td className="px-3 py-2">{member.email}</td>
                          <td className="px-3 py-2">{member.status ?? 'unknown'}</td>
                          <td className="px-3 py-2">{member.role ?? 'member'}</td>
                          <td className="px-3 py-2">{member.joinedAt ?? '-'}</td>
                        </tr>
                      ))
                    )}
                  </tbody>
                </table>
              </div>
            </div>
          </SectionCard>

          <SectionCard
            id="user-presets"
            hidden={activeSection !== 'user-presets'}
            title="List user preset untuk extension"
            description="Kombinasi email, cookies, password, dan Organization ID yang siap pakai untuk Ajem Sharing Extension."
            aside={
              <SectionNote
                label="Shortcut"
                description="Klik Copy combo buat ngisi semua field extension sekaligus. Pastikan owner & organisation sudah terdaftar di langkah sebelumnya."
              />
            }
          >
            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={handleSyncExtensionProfiles}
                className="rounded-xl border border-slate-300 bg-white px-4 py-2 text-xs font-semibold text-slate-700 shadow-sm transition hover:border-sky-300 hover:text-sky-600"
              >
                Sinkron dari data terbaru
              </button>
              <button
                type="button"
                onClick={handleResetExtensionProfiles}
                className="rounded-xl border border-rose-300 bg-white px-4 py-2 text-xs font-semibold text-rose-600 shadow-sm transition hover:border-rose-400 hover:text-rose-700"
              >
                Reset ke default demo
              </button>
              <p className="text-[11px] text-slate-500">
                Backend aktif: <span className="font-mono text-slate-700">{baseUrl}</span>
              </p>
            </div>

            <div className="grid gap-4 md:grid-cols-3">
              {extensionProfiles.map((profile) => {
                const isActive = copiedProfileId === profile.id;
                return (
                  <div
                    key={profile.id}
                    className={`rounded-2xl border bg-white p-4 text-sm shadow-sm transition ${
                      isActive
                        ? 'border-sky-400 shadow-sky-200/70'
                        : 'border-slate-200 hover:border-sky-200 hover:shadow-md'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <p className="text-sm font-semibold text-slate-800">{profile.persona}</p>
                      <span
                        className={`rounded-full px-2 py-1 text-[10px] font-semibold uppercase tracking-wide ${
                          isActive ? 'bg-sky-100 text-sky-700' : 'bg-slate-100 text-slate-500'
                        }`}
                      >
                        {isActive ? 'Copied' : 'Preset'}
                      </span>
                    </div>
                    {profile.description && (
                      <p className="mt-2 text-xs leading-relaxed text-slate-500">{profile.description}</p>
                    )}
                    <dl className="mt-3 space-y-3 text-xs text-slate-600">
                      <div>
                        <dt className="text-[10px] font-semibold uppercase tracking-wide text-slate-400">Email</dt>
                        <dd className="mt-1">
                          <input
                            value={profile.email}
                            onChange={(event) => handlePresetFieldChange(profile.id, 'email', event.target.value)}
                            className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 font-mono text-[11px] text-slate-700 shadow-sm focus:border-sky-400 focus:outline-none focus:ring-2 focus:ring-sky-200"
                          />
                        </dd>
                      </div>
                      <div>
                        <dt className="text-[10px] font-semibold uppercase tracking-wide text-slate-400">Password</dt>
                        <dd className="mt-1">
                          <input
                            value={profile.password}
                            onChange={(event) => handlePresetFieldChange(profile.id, 'password', event.target.value)}
                            className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 font-mono text-[11px] text-slate-700 shadow-sm focus:border-sky-400 focus:outline-none focus:ring-2 focus:ring-sky-200"
                          />
                        </dd>
                      </div>
                      <div>
                        <dt className="text-[10px] font-semibold uppercase tracking-wide text-slate-400">Cookies</dt>
                        <dd className="mt-1">
                          <textarea
                            value={profile.cookies}
                            onChange={(event) => handlePresetFieldChange(profile.id, 'cookies', event.target.value)}
                            className="min-h-[72px] w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 font-mono text-[11px] leading-relaxed text-slate-700 shadow-sm focus:border-sky-400 focus:outline-none focus:ring-2 focus:ring-sky-200"
                          />
                        </dd>
                      </div>
                      <div>
                        <dt className="text-[10px] font-semibold uppercase tracking-wide text-slate-400">
                          Organization ID
                        </dt>
                        <dd className="mt-1">
                          <input
                            value={profile.organizationId}
                            onChange={(event) =>
                              handlePresetFieldChange(profile.id, 'organizationId', event.target.value)
                            }
                            className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 font-mono text-[11px] text-slate-700 shadow-sm focus:border-sky-400 focus:outline-none focus:ring-2 focus:ring-sky-200"
                          />
                        </dd>
                      </div>
                    </dl>
                    {profile.usageHint && (
                      <p className="mt-3 text-[11px] text-slate-500">{profile.usageHint}</p>
                    )}
                    <button
                      type="button"
                      onClick={() => handleCopyProfile(profile)}
                      className={`mt-4 w-full rounded-xl px-3 py-2 text-sm font-semibold transition ${
                        isActive
                          ? 'bg-sky-600 text-white shadow hover:bg-sky-500'
                          : 'border border-slate-300 bg-white text-slate-700 shadow-sm hover:border-sky-300 hover:text-sky-600'
                      }`}
                    >
                      {isActive ? 'Copied to clipboard' : 'Copy combo'}
                    </button>
                  </div>
                );
              })}
            </div>
            {statusMessage(credentialPresetStatus)}
            <p className="mt-3 text-xs text-slate-500">
              Tips: Setelah ditempel di extension, jalankan OAuth mock, masukkan Organization ID yang sama, lalu minta seat
              atau akses Pro buat liat animasi unlock.
            </p>
          </SectionCard>

          <SectionCard
            id="seat-access"
            hidden={activeSection !== 'seat-access'}
            title="Seat and access"
            description="Simulate the extension workflow by pasting the ephemeral token that was issued out-of-band."
            aside={
              <SectionNote
                label="Extension flow"
                description="Seat requests are short lived. If you see an error, mint a fresh token from the extension."
              />
            }
          >
            <form onSubmit={handleSeatRequest} className="grid gap-3 sm:grid-cols-[3fr,auto]">
              <label className="text-sm font-medium text-slate-700">
                Ephemeral token
                <textarea
                  value={ephemeralToken ?? ''}
                  onChange={(event) => setEphemeralToken(event.target.value)}
                  className="mt-1 w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm shadow-sm focus:border-sky-400 focus:outline-none focus:ring-2 focus:ring-sky-200"
                  rows={3}
                  placeholder="Paste token issued by the extension"
                />
              </label>
              <button
                type="submit"
                className="mt-6 rounded-xl bg-slate-900 px-4 py-2 text-sm font-semibold text-white shadow-sm transition hover:bg-slate-700"
              >
                Request seat
              </button>
            </form>
            {statusMessage(ephemeralStatus)}

            {selectedOrg?.subscription && (
              <div className="rounded-2xl bg-slate-50 px-4 py-3 text-xs text-slate-600">
                <p className="font-semibold text-slate-700">Subscription</p>
                <p className="mt-1">
                  Plan: <span className="font-semibold text-slate-800">{selectedOrg.subscription.plan ?? 'n/a'}</span>
                </p>
                <p>Status: {selectedOrg.subscription.status ?? 'unknown'}</p>
                <p>Next billing: {selectedOrg.subscription.nextBillingDate ?? 'n/a'}</p>
              </div>
            )}
          </SectionCard>

          <div
            id="activity-log"
            className={activeSection === 'activity-log' ? 'block' : 'hidden'}
            aria-hidden={activeSection !== 'activity-log'}
          >
            <Timeline entries={timeline} onClear={handleClearTimeline} />
          </div>
        </div>
      </div>
    </div>
  );
}


