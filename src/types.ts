export interface User {
  id: string;
  name: string;
  email: string;
  avatarUrl?: string;
}

export interface Department {
  id: string;
  code: string; // DIVIPOLA
  name: string;
  capital: string;
  latitude: number;
  longitude: number;
  totalMunicipalities: number;
  visitedMunicipalities: number;
  isVisited: boolean;
  progressPercentage: number;
  description: string;
  geoJsonCoordinates?: [number, number][][]; // Simplified polygon
}

export interface Municipality {
  id: string;
  code: string; // DIVIPOLA
  departmentId: string;
  departmentName: string;
  name: string;
  latitude: number;
  longitude: number;
  lat?: number;
  lng?: number;
  isVisited: boolean;
  isHome?: boolean;
  thermalFloor?: string | null;
  trips?: TripEntry[];
  coverPhoto?: string;
  description?: string;
  tags?: string[];
  geoJsonCoordinates?: [number, number][][];
}

export interface ExpenseLog {
  id: string;
  tripEntryId: string;
  category: string;
  amountCop: number;
  date: string;
  notes: string;
}

export interface TripPhoto {
  id: string;
  tripEntryId: string;
  url: string;
  title?: string | null;
  caption?: string | null;
  uploadedAt: string;
}

export interface TripTransport {
  roadCondition: string; // 'Excelente' | 'Buena' | 'Regular' | 'Mala/Destapada'
  tollCount: number;
  hasTolls?: boolean;
  transportMode: string; // 'Carro propio' | 'Moto' | 'Autobús' | 'Avión' | 'Bicicleta' | etc.
  notes: string;
}

export interface TravelTag {
  id: number;
  code: string;
  name: string;
  icon: string;
}

export interface TripEntry {
  id: string;
  municipalityId: string;
  municipalityName: string;
  departmentName: string;
  userId: string;
  tripDate: string; // e.g. "10/Jul/2024"
  endDate?: string | null;
  label: string; // e.g. "Visita 1"
  isHomeTrip?: boolean;
  rating: number; // 1-5
  travelersCount?: number; // 1-99, default 1
  accommodation?: string | null;
  summary: string;
  foodReview: string;
  favoriteDish?: string;
  transportNotes: string;
  roadCondition?: string;
  hasTolls?: boolean;
  tollCount?: number;
  transportMode?: string;
  transport?: TripTransport;
  doNotForgetNotes: string;
  climateFeeling?: 'caliente' | 'templado' | 'frio' | 'paramo' | '';
  climateNotes?: string;
  weatherAvgTempC?: number | null;
  weatherCondition?: string | null;
  updatedAt?: string;
  tags?: TravelTag[];
  tagIds?: number[];
  companions?: string[];
  expenses: ExpenseLog[];
  photos: TripPhoto[];
}

export interface PassportMilestoneItem {
  id: number;
  code: string;
  category: string;
  title: string;
  subtitle: string;
  stampCode: string;
  stampKey: string;
  current: number;
  target: number;
  progressPercent: number;
  unlocked: boolean;
  unlockedAt: string | null;
  isNew: boolean;
}

export interface DepartmentCompleteStamp {
  stampKey: string;
  departmentId: string;
  departmentCode: string;
  departmentName: string;
  stampCode: string;
  totalMunicipalities: number;
  unlockedAt: string;
  isNew: boolean;
}

export interface PassportMilestonesData {
  unlockedCount: number;
  totalCount: number;
  unseenCount: number;
  milestones: PassportMilestoneItem[];
  completedDepartments: DepartmentCompleteStamp[];
}

export interface RecentPassportStamp {
  stampKey: string;
  stampCode: string;
  title: string;
  subtitle: string;
  kind: 'milestone' | 'department' | 'municipality' | string;
  unlockedAt: string;
}

export interface AccountProfile {
  id: string;
  fullName: string;
  email: string;
  createdAt: string;
  homeMunicipalityId: string | null;
  homeMunicipalityName: string | null;
  homeDepartmentName: string | null;
  visitedMunicipalitiesCount: number;
  totalMunicipalities: number;
  visitedDepartmentsCount: number;
  totalDepartments: number;
  totalTripsCount: number;
  totalPhotosCount: number;
  unlockedStampsCount: number;
  recentStamps: RecentPassportStamp[];
}
