export const TERMS_VERSION = '1.0.0';
export const PRIVACY_VERSION = '1.0.0';
export const LEGAL_EFFECTIVE_DATE = '2026-12-25';

export interface LegalEntityConfig {
  brandName: string;
  controllerName: string;
  controllerAddress: string;
  privacyEmail: string;
  contactEmail: string;
  contactPhone: string;
  jurisdiction: string;
  termsVersion: string;
  privacyVersion: string;
  effectiveDate: string;
}

export function getLegalConfig(): LegalEntityConfig {
  const contactEmail =
    process.env.NEXT_PUBLIC_CONTACT_EMAIL?.trim() || 'contacto@ddc-construccion.example';
  const privacyEmail =
    process.env.NEXT_PUBLIC_PRIVACY_EMAIL?.trim() || contactEmail;

  return {
    brandName: 'DDC — Delegación de la Construcción',
    controllerName:
      process.env.NEXT_PUBLIC_LEGAL_ENTITY_NAME?.trim() ||
      'Responsable del Tratamiento (configurar NEXT_PUBLIC_LEGAL_ENTITY_NAME)',
    controllerAddress:
      process.env.NEXT_PUBLIC_LEGAL_ADDRESS?.trim() ||
      process.env.NEXT_PUBLIC_OFFICE_LOCATION?.trim() ||
      'México (configurar NEXT_PUBLIC_LEGAL_ADDRESS)',
    privacyEmail,
    contactEmail,
    contactPhone:
      process.env.NEXT_PUBLIC_CONTACT_PHONE?.trim() || '+52 (000) 000-0000',
    jurisdiction: 'Estados Unidos Mexicanos',
    termsVersion: TERMS_VERSION,
    privacyVersion: PRIVACY_VERSION,
    effectiveDate: LEGAL_EFFECTIVE_DATE,
  };
}
