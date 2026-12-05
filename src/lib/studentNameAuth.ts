import { StudentAcademicProfile } from '../types';

const ACCOUNTS_KEY = 'netjrf_local_student_accounts_v1';

interface StoredStudentAccount {
  studentId: string;
  normalizedName: string;
  displayName: string;
  salt: string;
  passwordHash: string;
  isActive: boolean;
  createdAt: string;
}

function normalizeName(name: string): string {
  return name.trim().toLowerCase().replace(/\s+/g, ' ');
}

function generateSalt(): string {
  const bytes = new Uint8Array(16);
  crypto.getRandomValues(bytes);
  return Array.from(bytes, (b) => b.toString(16).padStart(2, '0')).join('');
}

export async function hashPasswordWithSalt(password: string, salt: string): Promise<string> {
  const data = new TextEncoder().encode(`${salt}:${password}`);
  const digest = await crypto.subtle.digest('SHA-256', data);
  return Array.from(new Uint8Array(digest), (b) => b.toString(16).padStart(2, '0')).join('');
}

function readAccounts(): StoredStudentAccount[] {
  try {
    const raw = localStorage.getItem(ACCOUNTS_KEY);
    return raw ? (JSON.parse(raw) as StoredStudentAccount[]) : [];
  } catch {
    return [];
  }
}

function writeAccounts(accounts: StoredStudentAccount[]): void {
  localStorage.setItem(ACCOUNTS_KEY, JSON.stringify(accounts));
}

export async function registerStudentWithName(params: {
  fullName: string;
  password: string;
  acceptedPolicies: boolean;
  baseProfile: StudentAcademicProfile;
}): Promise<{ ok: boolean; profile?: StudentAcademicProfile; message: string }> {
  const cleanName = params.fullName.trim();
  if (cleanName.length < 2) {
    return { ok: false, message: 'Please enter your full name (at least 2 characters).' };
  }
  if (!params.acceptedPolicies) {
    return { ok: false, message: 'Please accept the Privacy Policy and Terms & Conditions.' };
  }
  if (params.password.length < 6) {
    return { ok: false, message: 'Password must be at least 6 characters long.' };
  }

  const normalized = normalizeName(cleanName);
  const accounts = readAccounts();
  if (accounts.some((a) => a.normalizedName === normalized)) {
    return {
      ok: false,
      message: 'This student name is already registered. Please use the Login tab.',
    };
  }

  const salt = generateSalt();
  const passwordHash = await hashPasswordWithSalt(params.password, salt);
  const studentId = `stu-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;

  const newAccount: StoredStudentAccount = {
    studentId,
    normalizedName: normalized,
    displayName: cleanName,
    salt,
    passwordHash,
    isActive: true,
    createdAt: new Date().toISOString(),
  };

  writeAccounts([newAccount, ...accounts]);

  const profile: StudentAcademicProfile = {
    ...params.baseProfile,
    studentId,
    fullName: cleanName,
    email: '',
    isActive: true,
    approvalStatus: 'approved',
    role: 'student',
  };

  return { ok: true, profile, message: 'Account created! Signing you in...' };
}

export async function loginStudentWithName(params: {
  fullName: string;
  password: string;
  baseProfile: StudentAcademicProfile;
}): Promise<{ ok: boolean; profile?: StudentAcademicProfile; error?: string }> {
  const cleanName = params.fullName.trim();
  if (!cleanName || !params.password) {
    return { ok: false, error: 'कृपया अपना नाम और पासवर्ड दर्ज करें (Please enter your name and password).' };
  }

  const normalized = normalizeName(cleanName);
  const accounts = readAccounts();
  const account = accounts.find((a) => a.normalizedName === normalized);
  if (!account) {
    return { ok: false, error: 'Invalid student name or password.' };
  }
  if (!account.isActive) {
    return { ok: false, error: 'This student account is deactivated. Contact the administrator.' };
  }

  const hash = await hashPasswordWithSalt(params.password, account.salt);
  if (hash !== account.passwordHash) {
    return { ok: false, error: 'Invalid student name or password.' };
  }

  const profile: StudentAcademicProfile = {
    ...params.baseProfile,
    studentId: account.studentId,
    fullName: account.displayName,
    email: '',
    isActive: true,
    approvalStatus: 'approved',
    role: 'student',
  };

  return { ok: true, profile };
}

export function parseAnswerKeyText(raw: string): Record<number, 'A' | 'B' | 'C' | 'D'> {
  const map: Record<number, 'A' | 'B' | 'C' | 'D'> = {};
  const regex = /(\d{1,3})\s*[:.\-\s)]\s*\(?([A-Da-d])\)?/g;
  let m: RegExpExecArray | null;
  while ((m = regex.exec(raw)) !== null) {
    const qNum = Number(m[1]);
    const opt = m[2].toUpperCase() as 'A' | 'B' | 'C' | 'D';
    if (qNum > 0) map[qNum] = opt;
  }
  return map;
}
