export function getPublicSiteConfig() {
  return {
    contactEmail:
      process.env.NEXT_PUBLIC_CONTACT_EMAIL?.trim() || 'contacto@ddc-construccion.example',
    contactPhone:
      process.env.NEXT_PUBLIC_CONTACT_PHONE?.trim() || '+52 (000) 000-0000',
    privacyUrl: process.env.NEXT_PUBLIC_PRIVACY_URL?.trim() || '/privacidad',
    officeLocation:
      process.env.NEXT_PUBLIC_OFFICE_LOCATION?.trim() || 'México · Operación en Obra y Laboratorio',
  };
}
