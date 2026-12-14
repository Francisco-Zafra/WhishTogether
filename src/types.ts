export type Uid = string;

export type AvatarKind = 'initial' | 'photo' | 'icon';
export interface Avatar {
  kind: AvatarKind;
  /** photo: URL de imagen; icon: nombre del icono */
  value?: string;
}

export type Ambiente = 'limpio' | 'album' | 'fiesta' | 'pasteleria' | 'acuarela' | 'pixel';
export type Background = 'liso' | 'puntos' | 'rayas' | 'imagen';
export type TitleFont = 'redondeada' | 'elegante' | 'mano';
export type ViewMode = 'list' | 'grid';

export interface FichaColor {
  name: string;
  hex: string;
}

/** Sección de la ficha: lista de textos con título libre. */
export interface FichaList {
  id: string;
  title: string;
  items: string[];
}

export interface Ficha {
  sizes: { ropa: string; calzado: string; anillo: string };
  /** Siempre presente (fila fija con muestras de color). */
  colors: FichaColor[];
  /** Secciones editables: se pueden renombrar, quitar y añadir. */
  lists: FichaList[];
  updatedAt?: Date;
}

export interface UserProfile {
  uid: Uid;
  name: string;
  avatar: Avatar;
  quote?: string;
  accent: string;
  ambiente: Ambiente;
  background: Background;
  backgroundImage?: string;
  titleFont: TitleFont;
  defaultView: ViewMode;
  ficha: Ficha;
  /** true si el documento aún no existe (perfil por defecto) */
  placeholder?: boolean;
}

export type WishStatus = 'active' | 'pending';

export interface Wish {
  id: string;
  owner: Uid;
  createdBy: Uid;
  status: WishStatus;
  name: string;
  url?: string;
  imageUrl?: string;
  /** céntimos */
  price?: number;
  currency: 'EUR';
  occasionId?: string;
  notes?: string;
  order: number;
  /** 'pack': agrupa otros deseos (sus piezas); no tiene enlace, foto ni precio propios. */
  kind?: 'pack';
  /** Pieza de un pack: id del deseo pack al que pertenece. */
  packId?: string;
  /** Solo en casa: habitación (etiqueta de texto libre). */
  room?: string;
  createdAt?: Date;
  updatedAt?: Date;
}

export interface Occasion {
  id: string;
  name: string;
  date: Date;
  yearly: boolean;
  createdBy?: Uid;
}

export interface Teaser {
  id: string;
  recipient: Uid;
  createdBy: Uid;
  occasionId?: string;
  expectedDate: Date;
}

export interface Surprise {
  id: string;
  kind: 'surprise';
  recipient: Uid;
  name: string;
  url?: string;
  imageUrl?: string;
  price?: number;
  occasionId?: string;
  notes?: string;
  teaserId: string;
  expectedDate?: Date;
  createdAt?: Date;
}

export interface Idea {
  id: string;
  kind: 'idea';
  recipient: Uid;
  text: string;
  createdAt?: Date;
}

export type PrivateItem = Surprise | Idea;

export interface HistoryItem {
  id: string;
  recipient: Uid;
  giver: Uid;
  name: string;
  url?: string;
  imageUrl?: string;
  price?: number;
  occasionId?: string;
  occasionName?: string;
  deliveredAt: Date;
  wasSurprise: boolean;
  /** Entrada de un pack regalado: número de piezas (que van en sus propias entradas). */
  pieceCount?: number;
  /** Pieza de un pack regalado: id de la entrada del pack. */
  packId?: string;
  /** Posición de la pieza dentro de su pack. */
  pieceIndex?: number;
  /** Casa: de parte de quién llegó (texto libre; puede ser alguien de fuera). */
  from?: string;
  createdAt?: Date;
}

export interface Members {
  uids: Uid[];
  emails: string[];
}
