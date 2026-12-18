export interface PspoStoreFeatures {
  gym?: boolean | null;
  esthe?: boolean | null;
  sauna?: boolean | null;
  golf?: boolean | null;
  cafe?: boolean | null;
  staffed?: boolean | null;
  office?: boolean | null;
  karaoke?: boolean | null;
  tennis?: boolean | null;
  boulder?: boolean | null;
  izakaya?: boolean | null;
  [key: string]: boolean | null | undefined;
}

export interface PspoStore {
  id: string;
  title: string;
  name: string;
  furigana?: string;
  area: string;
  area_name: string;
  category: string;
  address: string;
  lat: number;
  lng: number;
  hours: string;
  staff_hours?: string | null;
  parking: string;
  tel: string;
  image: string;
  detail_url?: string | null;
  tags: string[];
  has_crunch_bench?: boolean;
  has_study_room?: boolean;
  has_office_reg?: boolean;
  has_lower_back_bench?: boolean;
  features: PspoStoreFeatures;
}

export type PspoTab = 'map' | 'list' | 'fav' | 'quiz';

export type PspoQuickFilter =
  | 'all'
  | 'fav'
  | 'cafe'
  | 'office'
  | 'crunch'
  | 'study'
  | 'sauna'
  | 'tennis'
  | 'boulder'
  | 'izakaya'
  | 'karaoke'
  | 'gym';

export type PspoSortMode = 'default' | 'distance' | 'name';

export type PspoQuizGenreKey =
  | 'unique'
  | 'spa'
  | 'sports'
  | 'beauty'
  | 'office'
  | 'machines'
  | 'regions'
  | 'collab'
  | 'systems'
  | 'history';

export interface PspoQuizQuestion {
  id: number;
  genre: PspoQuizGenreKey;
  genreName: string;
  question: string;
  options: string[];
  answer: number;
  explanation: string;
}

export interface PspoQuizGenreInfo {
  key: PspoQuizGenreKey;
  name: string;
  icon: string;
  desc: string;
}

export interface PspoUserLocation {
  lat: number;
  lng: number;
  accuracy?: number;
}

export interface PspoRouteInfo {
  storeId: string;
  storeTitle: string;
  loading?: boolean;
  distanceMeters?: number;
  durationSeconds?: number;
  fallbackStraightKm?: number;
  error?: string;
}
