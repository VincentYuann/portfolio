import React, { createContext, useContext, useState, useEffect, useCallback } from 'react';
import type { RealtimeChannel } from '@supabase/supabase-js';

interface ProjectRow {
  id?: string;
  title?: string;
  kanji?: string;
  category?: string;
  badge?: string;
  subtitle?: string;
  description?: string;
  overview?: string;
  image?: string;
  image_url?: string;
  tags?: string[];
  tech_stacks?: string[];
  metrics?: { label: string; value: string }[];
  bullets?: string[];
  start_date?: string;
  end_date?: string;
  is_active?: boolean;
  is_featured?: boolean;
  status_label?: string;
  display_order?: number;
  github_url?: string;
  github_link?: string;
  live_url?: string;
  live_link?: string;
  case_study_text?: string;
  links?: { github?: string; live?: string; caseStudyText?: string };
}

interface ExperienceRow {
  id?: string;
  title?: string;
  company?: string;
  location?: string;
  start_date?: string;
  startDate?: string;
  end_date?: string;
  endDate?: string;
  description?: string;
  overview?: string;
  bullets?: string[];
  tags?: string[];
  tech_stacks?: string[];
  is_active?: boolean;
  isActive?: boolean;
  status_label?: string;
  statusLabel?: string;
  logo_url?: string;
  logoUrl?: string;
  logo?: string;
  kanji?: string;
  kanji_subtitle?: string;
  kanjiSubtitle?: string;
  display_order?: number;
  displayOrder?: number;
}

export interface CapabilityPillar {
  label: string;
  items: string;
  tags?: string[];
}

export function parsePillarTags(pillar: { items?: string; tags?: string[] }): string[] {
  if (Array.isArray(pillar.tags) && pillar.tags.length > 0) {
    return pillar.tags.filter((t) => Boolean(t && t.trim() && !t.includes('\uFFFD') && !/^[\s·,・•|/]+$/.test(t)));
  }
  if (!pillar.items) return [];
  return pillar.items
    .replace(/\uFFFD/g, ' ')
    .replace(/[·・•|/]+/g, ' ')
    .split(/\s+/)
    .map((s) => s.trim())
    .filter((s) => Boolean(s.length > 0 && !s.includes('\uFFFD') && !/^[\s·,・•|/]+$/.test(s)));
}

export interface HankoCardLine {
  text: string;
  label: string;
  tooltip?: string;
}

export interface HankoCardConfig {
  headerLabel?: string;
  locationArchive?: string;
  statusBadge?: string;
  avatarUrl?: string;
  lines?: HankoCardLine[];
}

export interface OriginMilestone {
  era: string;
  title: string;
  subtitle?: string;
  tag?: string;
  description: string;
}

export interface OriginStoryConfig {
  badge?: string;
  headline?: string;
  leadParagraph?: string;
  milestones?: OriginMilestone[];
}

export interface HobbyItem {
  id: string;
  title: string;
  kanji?: string;
  category?: string;
  subtitle?: string;
  images: string[];
  whyDescription: string;
  metadata?: { label: string; value: string }[];
  displayOrder?: number;
}

export interface AboutMenuItem {
  id: string;
  title: string;
  kanji?: string;
  items: string[];
}

export interface SiteProfile {
  name: string;
  headline: string;
  tagline?: string;
  email: string;
  github: string;
  linkedin: string;
  role: string;
  avatar_url?: string;
  about_image_url?: string;
  education?: string;
  location?: string;
  career_objective?: string;
  about_me?: string;
  about_description?: string;
  capability_pillars: CapabilityPillar[];
  hanko_card?: HankoCardConfig;
  origin_story?: OriginStoryConfig;
  hobbies?: HobbyItem[];
  about_menu?: AboutMenuItem[];
}

export interface Project {
  id: string;
  title: string;
  kanji: string;
  category?: string;
  badge?: string;
  subtitle: string;
  description: string;
  image: string;
  tags: string[];
  metrics?: { label: string; value: string }[];
  overview: string;
  bullets?: string[];
  startDate?: string;
  endDate?: string;
  isActive?: boolean;
  statusLabel?: string;
  links: {
    github?: string;
    live?: string;
    caseStudyText?: string;
  };
  isFeatured?: boolean;
  displayOrder?: number;
}

export interface ExperienceRecord {
  id: string;
  title: string;
  company: string;
  location: string;
  startDate: string;
  endDate: string;
  description: string;
  overview?: string;
  bullets?: string[];
  tags?: string[];
  isActive?: boolean;
  statusLabel?: string;
  logoUrl?: string;
  kanji?: string;
  kanjiSubtitle?: string;
  displayOrder?: number;
}

export interface SiteData {
  profile: SiteProfile;
    projects: Project[];
  experiences: ExperienceRecord[];
  hobbies: HobbyItem[];
  loading: boolean;
  refresh: () => Promise<void>;
}

export const EMPTY_PROFILE: SiteProfile = {
  name: '',
  headline: '',
  tagline: '',
  email: '',
  github: '',
  linkedin: '',
  role: '',
  capability_pillars: [],
  hobbies: [],
};

const SiteDataContext = createContext<SiteData>({
  profile: EMPTY_PROFILE,
  projects: [],
  experiences: [],
  hobbies: [],
  loading: false,
  refresh: async () => {},
});

export const useSiteData = () => useContext(SiteDataContext);

function mapRowToProject(row: ProjectRow, index?: number): Project {
  const title = row.title || '';
  const id = row.id || title.toLowerCase().replace(/[^a-z0-9]+/g, '-');
  const overview = row.overview || row.description || '';

  const bullets: string[] = Array.isArray(row.bullets) ? row.bullets : [];

  const isFeatured = typeof row.is_featured === 'boolean' 
    ? row.is_featured 
    : false;

  const displayOrder = typeof row.display_order === 'number'
    ? row.display_order
    : (index ?? 0);

  const isActive = typeof row.is_active === 'boolean'
    ? row.is_active
    : (row.end_date?.toLowerCase().includes('present') || false);

  const startDate = row.start_date || '';
  const endDate = row.end_date || '';
  const statusLabel = row.status_label || (isActive ? 'ACTIVE / 稼働中' : 'COMPLETED / 完了');

  return {
    id,
    title,
    kanji: row.kanji || '',
    category: row.category || undefined,
    badge: row.badge || '',
    subtitle: row.subtitle || '',
    description: overview,
    image: row.image || '',
    tags: Array.isArray(row.tech_stacks) ? row.tech_stacks : [],
    metrics: [],
    overview,
    bullets,
    startDate,
    endDate,
    isActive,
    statusLabel,
    links: {
      github: row.github_link || '',
      live: row.live_link || '',
      caseStudyText: row.case_study_text || '',
    },
    isFeatured,
    displayOrder,
  };
}

export const SiteDataProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [profile, setProfile] = useState<SiteProfile>(() => {
    if (typeof window !== 'undefined') {
      try {
        const cached = localStorage.getItem('portfolio_profile_cache');
        if (cached) {
          return JSON.parse(cached);
        }
      } catch (e) {
        console.warn('Profile cache parse error', e);
      }
    }
    return EMPTY_PROFILE;
  });

  const [projects, setProjects] = useState<Project[]>(() => {
    if (typeof window !== 'undefined') {
      try {
        const cached = localStorage.getItem('portfolio_projects_cache');
        if (cached) return JSON.parse(cached);
      } catch (e) {
        console.warn('Projects cache parse error', e);
      }
    }
    return [];
  });

  const [experiences, setExperiences] = useState<ExperienceRecord[]>(() => {
    if (typeof window !== 'undefined') {
      try {
        const cached = localStorage.getItem('portfolio_experience_cache');
        if (cached) return JSON.parse(cached);
      } catch (e) {
        console.warn('Experience cache parse error', e);
      }
    }
    return [];
  });

  const [loading, setLoading] = useState(false);

  const fetchAll = useCallback(async () => {
    const { supabase } = await import('../lib/supabase');
    if (!supabase) { setLoading(false); return; }

    try {
      const [profileRes, projectsRes, expRes] = await Promise.all([
        supabase.from('profile').select('*').eq('id', 1).single(),
        supabase.from('projects').select('*').order('created_at'),
        supabase.from('experience').select('*').order('created_at'),
      ]);

      if (profileRes.data) {
        const row = profileRes.data;
        const dbHanko = row.hanko_card && typeof row.hanko_card === 'object' ? row.hanko_card : undefined;
        let localHankoOverride: HankoCardConfig | null = null;
        try {
          const cached = localStorage.getItem('portfolio_hanko_card_override');
          if (cached) localHankoOverride = JSON.parse(cached);
        } catch {}

        const mappedHankoCard: HankoCardConfig | undefined = dbHanko || localHankoOverride || undefined;

        const dbOrigin = row.origin_story && typeof row.origin_story === 'object' ? row.origin_story : undefined;
        let localOriginOverride: OriginStoryConfig | null = null;
        try {
          const cachedOrigin = localStorage.getItem('portfolio_origin_story_override');
          if (cachedOrigin) localOriginOverride = JSON.parse(cachedOrigin);
        } catch {}

        const mappedOriginStory: OriginStoryConfig | undefined = dbOrigin || localOriginOverride || undefined;

        const dbHobbies = Array.isArray(row.hobbies) ? row.hobbies : null;
        let localHobbiesOverride: HobbyItem[] | null = null;
        try {
          const cachedHobbies = localStorage.getItem('portfolio_hobbies_override');
          if (cachedHobbies) localHobbiesOverride = JSON.parse(cachedHobbies);
        } catch {}

        const mappedHobbies: HobbyItem[] =
          dbHobbies ||
          (localHobbiesOverride && Array.isArray(localHobbiesOverride)
            ? localHobbiesOverride
            : []);

        if (dbHobbies) {
          try {
            localStorage.setItem('portfolio_hobbies_override', JSON.stringify(dbHobbies));
          } catch {}
        }
        if (dbHanko) {
          try {
            localStorage.setItem('portfolio_hanko_card_override', JSON.stringify(dbHanko));
          } catch {}
        }
        if (dbOrigin) {
          try {
            localStorage.setItem('portfolio_origin_story_override', JSON.stringify(dbOrigin));
          } catch {}
        }

        const mappedProfile: SiteProfile = {
          name:     row.name     || '',
          headline: row.headline || '',
          tagline:  row.tagline  || '',
          avatar_url: row.avatar_url || '',
          about_image_url: row.about_image_url || '',
          education: row.education || (row.hanko_card ? row.hanko_card.headerLabel : '') || 'Drexel University · CS & Math',
          location: row.location || (row.hanko_card ? row.hanko_card.locationArchive : '') || 'Philadelphia, PA',
          career_objective: row.career_objective || '',
          about_me: row.about_me || '',
          about_description: row.about_description || 'Education, engineering background, and future aspirations.',
          about_menu: Array.isArray(row.about_menu) ? row.about_menu : [],
          email:    row.email    || '',
          github:   row.github   || '',
          linkedin: row.linkedin || '',
          role:     row.role     || '',
          capability_pillars: Array.isArray(row.capability_pillars)
            ? row.capability_pillars.map((p: Partial<CapabilityPillar>) => ({
                label: (p.label || '').trim(),
                tags: parsePillarTags(p),
                items: p.items || '',
              }))
            : [],
          hanko_card: mappedHankoCard,
          origin_story: mappedOriginStory,
          hobbies: mappedHobbies,
        };
        setProfile(mappedProfile);
        try {
          localStorage.setItem('portfolio_profile_cache', JSON.stringify(mappedProfile));
        } catch {}
      } else {
        setProfile(EMPTY_PROFILE);
      }

      if (projectsRes.data && projectsRes.data.length > 0) {
        const mapped = (projectsRes.data as ProjectRow[]).map((row, idx) => {
          return mapRowToProject(row, idx);
        });

        mapped.sort((a, b) => (a.displayOrder ?? 0) - (b.displayOrder ?? 0));
        setProjects(mapped);
        try {
          localStorage.setItem('portfolio_projects_cache', JSON.stringify(mapped));
        } catch {}
      } else {
        setProjects([]);
      }

      if (expRes.data && expRes.data.length > 0) {
        const mappedExp: ExperienceRecord[] = (expRes.data as ExperienceRow[]).map((row, idx) => {
          const isCurrent =
            row.is_active ??
            row.isActive ??
            (row.end_date?.toLowerCase().includes('present') ||
              row.endDate?.toLowerCase().includes('present') ||
              idx === 0);

          let bullets: string[] = [];
          if (Array.isArray(row.bullets) && row.bullets.length > 0) {
            bullets = row.bullets;
          } else if (row.description) {
            bullets = row.description
              .split(/(?<=[.!?])\s+/)
              .map((p: string) => p.trim())
              .filter((p: string) => p.length > 0);
          }

          const overview =
            row.overview ||
            (idx === 0
              ? 'High-performance AI inference infrastructure studio specializing in local-first edge LLMs, real-time telemetry pipelines, and artisanal WebGL interfaces.'
              : idx === 1
              ? 'Global AI automation consultancy delivering RAG pipeline integrations, vector retrieval systems, and continuous delivery middleware for enterprise clients.'
              : row.description || '');

          const defaultTags =
            idx === 0
              ? ['C++', 'CUDA', 'TimescaleDB', 'WebSockets', 'WebGL', 'React']
              : idx === 1
              ? ['LlamaIndex', 'Qdrant', 'Flask', 'Docker', 'Jenkins', 'n8n']
              : ['Rust', 'PostgreSQL', 'TypeScript'];

          const tags = Array.isArray(row.tags) && row.tags.length > 0
            ? row.tags
            : Array.isArray(row.tech_stacks) && row.tech_stacks.length > 0
            ? row.tech_stacks
            : defaultTags;

          return {
            id: row.id || crypto.randomUUID(),
            title: row.title || '',
            company: row.company || '',
            location: row.location || '',
            startDate: row.start_date || row.startDate || '',
            endDate: row.end_date || row.endDate || '',
            description: row.description || '',
            overview,
            bullets,
            tags,
            isActive: isCurrent,
            statusLabel:
              row.status_label ||
              row.statusLabel ||
              (isCurrent ? 'ACTIVE / 現職' : '歴任 / COMPLETED'),
            logoUrl: row.logo_url || row.logoUrl || row.logo || '',
            kanji: row.kanji || (idx === 0 ? '木' : idx === 1 ? '墨' : idx === 2 ? '明' : '原'),
            kanjiSubtitle:
              row.kanji_subtitle ||
              row.kanjiSubtitle ||
              (idx === 0 ? 'AI' : idx === 1 ? 'SUMI' : idx === 2 ? 'CRAFT' : 'SYS'),
            displayOrder:
              typeof row.display_order === 'number'
                ? row.display_order
                : typeof row.displayOrder === 'number'
                ? row.displayOrder
                : idx,
          };
        });

        mappedExp.sort((a, b) => (a.displayOrder ?? 0) - (b.displayOrder ?? 0));
        setExperiences(mappedExp);
        try {
          localStorage.setItem('portfolio_experience_cache', JSON.stringify(mappedExp));
        } catch {}
      } else {
        setExperiences([]);
      }
    } catch (err) {
      console.warn('Error loading site data from Supabase:', err);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    let timer: ReturnType<typeof setTimeout> | undefined;
    let idleId: number | undefined;
    let channel: RealtimeChannel | null = null;

    const startSync = async () => {
      fetchAll();

      const { supabase } = await import('../lib/supabase');
      if (!supabase) return;
      channel = supabase
        .channel('schema-realtime-sync')
        .on('postgres_changes', { event: '*', schema: 'public' }, () => {
          fetchAll();
        })
        .subscribe();
    };

    if (typeof window.requestIdleCallback === 'function') {
      idleId = window.requestIdleCallback(startSync, { timeout: 2000 });
    } else {
      timer = setTimeout(startSync, 1000);
    }

    return () => {
      if (idleId !== undefined && typeof window.cancelIdleCallback === 'function') {
        window.cancelIdleCallback(idleId);
      }
      if (timer !== undefined) {
        clearTimeout(timer);
      }
      if (channel) {
        const ch = channel;
        import('../lib/supabase').then(({ supabase }) => {
          supabase?.removeChannel(ch);
        });
      }
    };
  }, [fetchAll]);

  return (
    <SiteDataContext.Provider
      value={{
        profile,
        projects,
        experiences,
        hobbies: profile.hobbies || [],
        loading,
        refresh: fetchAll,
      }}
    >
      {children}
    </SiteDataContext.Provider>
  );
};
