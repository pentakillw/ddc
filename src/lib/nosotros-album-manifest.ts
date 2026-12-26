export type AlbumCategory =
  | 'Todas'
  | 'Archivo de Obra'
  | 'Obra y Puentes'
  | 'Presas y Tierra'
  | 'Laboratorio y Muestras'
  | 'Aviación y Pistas';

export interface AlbumPhoto {
  id: string;
  src: string;
  filename: string;
  label: string;
  category: Exclude<AlbumCategory, 'Todas'>;
  alt: string;
}

export const NOSOTROS_ALBUM_MANIFEST: AlbumPhoto[] = [
  {
    "id": "archivo-01",
    "src": "/images/album-ddc/ddc-archivo-01.jpg",
    "filename": "ddc-archivo-01.jpg",
    "label": "Registro 01",
    "category": "Archivo de Obra",
    "alt": "Fotografía de archivo de obra DDC — Registro 01"
  },
  {
    "id": "archivo-02",
    "src": "/images/album-ddc/ddc-archivo-02.jpg",
    "filename": "ddc-archivo-02.jpg",
    "label": "Registro 02",
    "category": "Archivo de Obra",
    "alt": "Fotografía de archivo de obra DDC — Registro 02"
  },
  {
    "id": "archivo-03",
    "src": "/images/album-ddc/ddc-archivo-03.jpg",
    "filename": "ddc-archivo-03.jpg",
    "label": "Registro 03",
    "category": "Archivo de Obra",
    "alt": "Fotografía de archivo de obra DDC — Registro 03"
  },
  {
    "id": "archivo-04",
    "src": "/images/album-ddc/ddc-archivo-04.jpg",
    "filename": "ddc-archivo-04.jpg",
    "label": "Registro 04",
    "category": "Archivo de Obra",
    "alt": "Fotografía de archivo de obra DDC — Registro 04"
  },
  {
    "id": "archivo-05",
    "src": "/images/album-ddc/ddc-archivo-05.jpg",
    "filename": "ddc-archivo-05.jpg",
    "label": "Registro 05",
    "category": "Archivo de Obra",
    "alt": "Fotografía de archivo de obra DDC — Registro 05"
  },
  {
    "id": "archivo-06",
    "src": "/images/album-ddc/ddc-archivo-06.jpg",
    "filename": "ddc-archivo-06.jpg",
    "label": "Registro 06",
    "category": "Archivo de Obra",
    "alt": "Fotografía de archivo de obra DDC — Registro 06"
  },
  {
    "id": "archivo-07",
    "src": "/images/album-ddc/ddc-archivo-07.jpg",
    "filename": "ddc-archivo-07.jpg",
    "label": "Registro 07",
    "category": "Archivo de Obra",
    "alt": "Fotografía de archivo de obra DDC — Registro 07"
  },
  {
    "id": "archivo-08",
    "src": "/images/album-ddc/ddc-archivo-08.jpg",
    "filename": "ddc-archivo-08.jpg",
    "label": "Registro 08",
    "category": "Archivo de Obra",
    "alt": "Fotografía de archivo de obra DDC — Registro 08"
  },
  {
    "id": "archivo-09",
    "src": "/images/album-ddc/ddc-archivo-09.jpg",
    "filename": "ddc-archivo-09.jpg",
    "label": "Registro 09",
    "category": "Archivo de Obra",
    "alt": "Fotografía de archivo de obra DDC — Registro 09"
  },
  {
    "id": "archivo-10",
    "src": "/images/album-ddc/ddc-archivo-10.jpg",
    "filename": "ddc-archivo-10.jpg",
    "label": "Registro 10",
    "category": "Archivo de Obra",
    "alt": "Fotografía de archivo de obra DDC — Registro 10"
  },
  {
    "id": "archivo-11",
    "src": "/images/album-ddc/ddc-archivo-11.jpg",
    "filename": "ddc-archivo-11.jpg",
    "label": "Registro 11",
    "category": "Archivo de Obra",
    "alt": "Fotografía de archivo de obra DDC — Registro 11"
  },
  {
    "id": "archivo-12",
    "src": "/images/album-ddc/ddc-archivo-12.jpg",
    "filename": "ddc-archivo-12.jpg",
    "label": "Registro 12",
    "category": "Archivo de Obra",
    "alt": "Fotografía de archivo de obra DDC — Registro 12"
  },
  {
    "id": "archivo-13",
    "src": "/images/album-ddc/ddc-archivo-13.jpg",
    "filename": "ddc-archivo-13.jpg",
    "label": "Registro 13",
    "category": "Archivo de Obra",
    "alt": "Fotografía de archivo de obra DDC — Registro 13"
  },
  {
    "id": "archivo-14",
    "src": "/images/album-ddc/ddc-archivo-14.jpg",
    "filename": "ddc-archivo-14.jpg",
    "label": "Registro 14",
    "category": "Archivo de Obra",
    "alt": "Fotografía de archivo de obra DDC — Registro 14"
  },
  {
    "id": "archivo-15",
    "src": "/images/album-ddc/ddc-archivo-15.jpg",
    "filename": "ddc-archivo-15.jpg",
    "label": "Registro 15",
    "category": "Archivo de Obra",
    "alt": "Fotografía de archivo de obra DDC — Registro 15"
  },
  {
    "id": "archivo-16",
    "src": "/images/album-ddc/ddc-archivo-16.jpg",
    "filename": "ddc-archivo-16.jpg",
    "label": "Registro 16",
    "category": "Archivo de Obra",
    "alt": "Fotografía de archivo de obra DDC — Registro 16"
  },
  {
    "id": "archivo-17",
    "src": "/images/album-ddc/ddc-archivo-17.jpg",
    "filename": "ddc-archivo-17.jpg",
    "label": "Registro 17",
    "category": "Archivo de Obra",
    "alt": "Fotografía de archivo de obra DDC — Registro 17"
  },
  {
    "id": "archivo-18",
    "src": "/images/album-ddc/ddc-archivo-18.jpg",
    "filename": "ddc-archivo-18.jpg",
    "label": "Registro 18",
    "category": "Archivo de Obra",
    "alt": "Fotografía de archivo de obra DDC — Registro 18"
  },
  {
    "id": "archivo-19",
    "src": "/images/album-ddc/ddc-archivo-19.jpg",
    "filename": "ddc-archivo-19.jpg",
    "label": "Registro 19",
    "category": "Archivo de Obra",
    "alt": "Fotografía de archivo de obra DDC — Registro 19"
  },
  {
    "id": "archivo-20",
    "src": "/images/album-ddc/ddc-archivo-20.jpg",
    "filename": "ddc-archivo-20.jpg",
    "label": "Registro 20",
    "category": "Archivo de Obra",
    "alt": "Fotografía de archivo de obra DDC — Registro 20"
  },
  {
    "id": "archivo-21",
    "src": "/images/album-ddc/ddc-archivo-21.jpg",
    "filename": "ddc-archivo-21.jpg",
    "label": "Registro 21",
    "category": "Archivo de Obra",
    "alt": "Fotografía de archivo de obra DDC — Registro 21"
  },
  {
    "id": "archivo-22",
    "src": "/images/album-ddc/ddc-archivo-22.jpg",
    "filename": "ddc-archivo-22.jpg",
    "label": "Registro 22",
    "category": "Archivo de Obra",
    "alt": "Fotografía de archivo de obra DDC — Registro 22"
  },
  {
    "id": "archivo-23",
    "src": "/images/album-ddc/ddc-archivo-23.jpg",
    "filename": "ddc-archivo-23.jpg",
    "label": "Registro 23",
    "category": "Archivo de Obra",
    "alt": "Fotografía de archivo de obra DDC — Registro 23"
  },
  {
    "id": "archivo-24",
    "src": "/images/album-ddc/ddc-archivo-24.jpg",
    "filename": "ddc-archivo-24.jpg",
    "label": "Registro 24",
    "category": "Archivo de Obra",
    "alt": "Fotografía de archivo de obra DDC — Registro 24"
  },
  {
    "id": "archivo-25",
    "src": "/images/album-ddc/ddc-archivo-25.jpg",
    "filename": "ddc-archivo-25.jpg",
    "label": "Registro 25",
    "category": "Archivo de Obra",
    "alt": "Fotografía de archivo de obra DDC — Registro 25"
  },
  {
    "id": "archivo-26",
    "src": "/images/album-ddc/ddc-archivo-26.jpg",
    "filename": "ddc-archivo-26.jpg",
    "label": "Registro 26",
    "category": "Archivo de Obra",
    "alt": "Fotografía de archivo de obra DDC — Registro 26"
  },
  {
    "id": "archivo-27",
    "src": "/images/album-ddc/ddc-archivo-27.jpg",
    "filename": "ddc-archivo-27.jpg",
    "label": "Registro 27",
    "category": "Archivo de Obra",
    "alt": "Fotografía de archivo de obra DDC — Registro 27"
  },
  {
    "id": "archivo-28",
    "src": "/images/album-ddc/ddc-archivo-28.jpg",
    "filename": "ddc-archivo-28.jpg",
    "label": "Registro 28",
    "category": "Archivo de Obra",
    "alt": "Fotografía de archivo de obra DDC — Registro 28"
  },
  {
    "id": "archivo-29",
    "src": "/images/album-ddc/ddc-archivo-29.jpg",
    "filename": "ddc-archivo-29.jpg",
    "label": "Registro 29",
    "category": "Archivo de Obra",
    "alt": "Fotografía de archivo de obra DDC — Registro 29"
  },
  {
    "id": "archivo-30",
    "src": "/images/album-ddc/ddc-archivo-30.jpg",
    "filename": "ddc-archivo-30.jpg",
    "label": "Registro 30",
    "category": "Archivo de Obra",
    "alt": "Fotografía de archivo de obra DDC — Registro 30"
  },
  {
    "id": "archivo-31",
    "src": "/images/album-ddc/ddc-archivo-31.jpg",
    "filename": "ddc-archivo-31.jpg",
    "label": "Registro 31",
    "category": "Archivo de Obra",
    "alt": "Fotografía de archivo de obra DDC — Registro 31"
  },
  {
    "id": "archivo-32",
    "src": "/images/album-ddc/ddc-archivo-32.jpg",
    "filename": "ddc-archivo-32.jpg",
    "label": "Registro 32",
    "category": "Archivo de Obra",
    "alt": "Fotografía de archivo de obra DDC — Registro 32"
  }
];
