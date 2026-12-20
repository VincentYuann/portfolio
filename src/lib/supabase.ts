import { createClient } from '@supabase/supabase-js';

const supabaseUrl = import.meta.env.VITE_SUPABASE_URL || '';
const supabaseAnonKey = import.meta.env.VITE_SUPABASE_ANON_KEY || '';

export const S3_STORAGE_ENDPOINT = import.meta.env.VITE_SUPABASE_STORAGE_S3_ENDPOINT || '';
export const S3_STORAGE_REGION = import.meta.env.VITE_SUPABASE_STORAGE_REGION || 'us-west-2';

export const supabase = (supabaseUrl && supabaseAnonKey)
  ? createClient(supabaseUrl, supabaseAnonKey)
  : null;

export const RESUME_BUCKET = 'portfolio-assets';
export const RESUME_PDF_FILENAME = 'resumes/vincent-yuan-cv.pdf';

export function getOAuthRedirectUrl(): string {
  if (typeof window !== 'undefined') {
    const origin = window.location.origin;
    let pathname = window.location.pathname;

    if (pathname.endsWith('.html') || pathname.endsWith('.htm')) {
      pathname = pathname.substring(0, pathname.lastIndexOf('/') + 1);
    }

    if (!pathname.endsWith('/')) {
      pathname += '/';
    }

    return `${origin}${pathname}`;
  }
  return 'https://vincentyuann.github.io/VincentYuann/';
}

export function formatErrorMessage(err: unknown): string {
  if (!err) return 'An unknown error occurred.';
  if (typeof err === 'string') return err;
  if (err instanceof Error) return err.message;
  if (typeof err === 'object') {
    const readStr = (key: string): string | null => {
      if (key in err) {
        const val = (err as Record<string, unknown>)[key];
        if (typeof val === 'string' && val) return val;
      }
      return null;
    };
    const msg =
      readStr('message') ||
      readStr('error_description') ||
      readStr('error') ||
      readStr('msg') ||
      readStr('statusText');
    if (msg) return msg;
    try {
      const json = JSON.stringify(err);
      if (json && json !== '{}') return json;
    } catch {
    }
  }
  return String(err);
}

export function withTimeout<T>(
  promise: Promise<T>,
  timeoutMs = 15000,
  errorMsg = 'Operation timed out. Please check your network and try again.'
): Promise<T> {
  return Promise.race([
    promise,
    new Promise<T>((_, reject) =>
      setTimeout(() => reject(new Error(errorMsg)), timeoutMs)
    ),
  ]);
}

let cachedResumeLink: string | null = null;

export function setCachedResumeLink(url: string) {
  cachedResumeLink = url;
}

export function getResumePdfUrl(): string {
  if (cachedResumeLink) {
    return cachedResumeLink;
  }

  if (import.meta.env.VITE_RESUME_PDF_URL) {
    return import.meta.env.VITE_RESUME_PDF_URL;
  }

  if (supabase) {
    const { data } = supabase.storage
      .from(RESUME_BUCKET)
      .getPublicUrl(RESUME_PDF_FILENAME);
    if (data?.publicUrl) return data.publicUrl;
  }

  if (supabaseUrl) {
    const projectRef = supabaseUrl.replace('https://', '').split('.')[0];
    if (projectRef) {
      return `https://${projectRef}.supabase.co/storage/v1/object/public/${RESUME_BUCKET}/${RESUME_PDF_FILENAME}`;
    }
  }

  return './resume.pdf';
}

export async function uploadResumePdf(file: File): Promise<string> {
  if (!supabase) {
    throw new Error('Supabase client is not configured.');
  }

  let res = await supabase.storage
    .from(RESUME_BUCKET)
    .upload(RESUME_PDF_FILENAME, file, {
      upsert: true,
      contentType: 'application/pdf',
      cacheControl: '0',
    });

  if (res.error) {
    const rawMsg = formatErrorMessage(res.error).toLowerCase();
    if (rawMsg.includes('bucket not found') || rawMsg.includes('not found')) {
      const fallbackRes = await supabase.storage
        .from('resume')
        .upload('vincent-yuan-cv.pdf', file, {
          upsert: true,
          contentType: 'application/pdf',
          cacheControl: '0',
        });
      if (fallbackRes.error) {
        throw new Error(formatErrorMessage(fallbackRes.error));
      }
    } else {
      throw new Error(formatErrorMessage(res.error));
    }
  }

  const { data } = supabase.storage
    .from(RESUME_BUCKET)
    .getPublicUrl(RESUME_PDF_FILENAME);

  const rawPublicUrl = data?.publicUrl || '';
  const timestamp = Date.now();
  const publicUrl = rawPublicUrl ? `${rawPublicUrl}?v=${timestamp}` : '';

  if (publicUrl) {
    cachedResumeLink = publicUrl;
    try {
      await supabase.from('resume_latex').upsert({
        id: 1,
        resume_link: publicUrl,
        updated_at: new Date(timestamp).toISOString(),
      });
    } catch (e) {
      console.warn('Could not sync resume_link to resume_latex:', e);
    }
  }

  return publicUrl;
}

export async function uploadAssetImage(file: File, folder: string = 'projects'): Promise<string> {
  if (!supabase) {
    return new Promise((resolve, reject) => {
      const reader = new FileReader();
      reader.onload = () => resolve(reader.result as string);
      reader.onerror = reject;
      reader.readAsDataURL(file);
    });
  }

  const cleanName = file.name.toLowerCase().replace(/[^a-z0-9.-]/g, '_');
  const path = `${folder}/${Date.now()}-${cleanName}`;

  const { error } = await supabase.storage
    .from(RESUME_BUCKET)
    .upload(path, file, {
      upsert: true,
      contentType: file.type || 'image/jpeg',
      cacheControl: '3600',
    });

  if (error) {
    console.warn('Storage upload warning, attempting fallback or data URL:', error);
    return new Promise((resolve) => {
      const reader = new FileReader();
      reader.onload = () => resolve(reader.result as string);
      reader.onerror = () => resolve('./images/sumi-os-workspace.webp');
      reader.readAsDataURL(file);
    });
  }

  const { data } = supabase.storage
    .from(RESUME_BUCKET)
    .getPublicUrl(path);

  if (data?.publicUrl) {
    return data.publicUrl;
  }

  return `https://${supabaseUrl.replace('https://', '').split('.')[0]}.supabase.co/storage/v1/object/public/${RESUME_BUCKET}/${path}`;
}

export const uploadProjectImage = (file: File) => uploadAssetImage(file, 'projects');
export const uploadExperienceLogo = (file: File) => uploadAssetImage(file, 'experience');
export const uploadHobbyImage = (file: File) => uploadAssetImage(file, 'hobbies');
export const uploadProfileAvatar = (file: File) => uploadAssetImage(file, 'avatars');

export interface ResumeData {
  latex: string;
  resumeLink: string;
}

export async function fetchResumeData(): Promise<ResumeData | null> {
  if (!supabase) return null;

  try {
    const { data, error } = await supabase
      .from('resume_latex')
      .select('latex, resume_link, content, updated_at')
      .eq('id', 1)
      .single();

    if (error || !data) return null;
    const latex = data.latex || data.content || '';
    let resumeLink = data.resume_link || '';
    if (resumeLink) {
      if (!resumeLink.includes('?v=')) {
        const v = data.updated_at ? new Date(data.updated_at).getTime() : Date.now();
        resumeLink = `${resumeLink}?v=${v}`;
      }
      cachedResumeLink = resumeLink;
    }
    return { latex, resumeLink };
  } catch (err) {
    console.warn('Could not fetch resume data from Supabase:', err);
    return null;
  }
}

export async function fetchResumeLatex(): Promise<string | null> {
  const data = await fetchResumeData();
  return data?.latex || null;
}

interface ResumeLatexPayload {
  id: number;
  latex: string;
  content: string;
  updated_at: string;
  resume_link?: string;
}

export async function saveResumeLatex(content: string, resumeLink?: string) {
  if (!supabase) {
    throw new Error('Supabase client is not configured.');
  }

  const payload: ResumeLatexPayload = {
    id: 1,
    latex: content || '',
    content: content || '',
    updated_at: new Date().toISOString(),
  };

  if (resumeLink) {
    payload.resume_link = resumeLink;
    cachedResumeLink = resumeLink;
  }

  const { error } = await supabase
    .from('resume_latex')
    .upsert(payload, { onConflict: 'id' });

  if (error) {
    throw new Error(formatErrorMessage(error));
  }
}

export interface ContactMessage {
  name: string;
  email: string;
  message: string;
  topic?: string;
  honeypot?: string;
}

export async function sendContactMessage(payload: ContactMessage) {
  if (!supabase) {
    console.warn('Supabase is not configured; simulated send:', payload);
    return { success: true, simulated: true };
  }

  try {
    const { data, error } = await supabase.functions.invoke('send-contact-email', {
      body: {
        name: payload.name,
        email: payload.email,
        message: payload.message,
        topic: payload.topic || 'General Inquiry',
        honeypot: payload.honeypot || '',
      },
    });

    if (error) {
      console.error('Supabase Edge Function invocation error:', error);
      return { success: false, error: formatErrorMessage(error) };
    }

    if (data && data.error) {
      return { success: false, error: data.error };
    }

    return { success: true, data };
  } catch (err) {
    console.error('Failed to submit contact message:', err);
    return { success: false, error: formatErrorMessage(err) };
  }
}
