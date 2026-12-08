import type { Translation } from '@encore/i18n';
import type { en } from './en';

/** Arabic. Plural messages list zero | one | two | few | many | other (ADR-005). */
const ar: Translation<typeof en> = {
  ui: {
    coins: 'لا عملات | عملة واحدة | عملتان | {count} عملات | {count} عملة | {count} عملة',
    gifts: {
      rose: 'وردة',
      clap: 'تصفيق',
      star: 'نجمة',
      cake: 'كعكة',
      rocket: 'صاروخ',
      crown: 'تاج',
    },
    giftCard: { label: 'إرسال {gift} مقابل {coins}' },
    chat: { giftSent: 'أرسل {gift} · {coins}' },
    streams: {
      loading: 'جارٍ تحميل البثوث…',
      empty: 'لا توجد بثوث بعد.',
      live: 'مباشر',
      offline: 'غير متصل',
      retry: 'حاول مرة أخرى',
    },
    toast: { dismiss: 'إغلاق الإشعار' },
    locale: { label: 'اللغة' },
  },
};

export default ar;
