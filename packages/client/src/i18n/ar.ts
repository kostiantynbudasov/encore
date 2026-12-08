import type { Translation } from '@encore/i18n';
import type { en } from './en';

const ar: Translation<typeof en> = {
  common: {
    errors: {
      VALIDATION_ERROR: 'يرجى التحقق مما أدخلته.',
      UNAUTHORIZED: 'يرجى تسجيل الدخول مرة أخرى.',
      FORBIDDEN: 'ليس لديك صلاحية الوصول إلى هذا.',
      NOT_FOUND: 'لم نتمكن من العثور على ذلك.',
      STREAM_OFFLINE: 'هذا البث غير متصل.',
      INSUFFICIENT_FUNDS: 'لا توجد عملات كافية لهذه الهدية.',
      RATE_LIMITED: 'تمهّل: أنت ترسل بسرعة كبيرة.',
      BANNED: 'أنت محظور من الدردشة حاليًا.',
      INTERNAL: 'حدث خطأ ما. يرجى المحاولة مرة أخرى.',
    },
    validation: {
      NICKNAME: 'من 3 إلى 20 حرفًا: أحرف لاتينية أو أرقام أو شرطة سفلية.',
      MESSAGE_EMPTY: 'لا يمكن أن تكون الرسالة فارغة.',
      MESSAGE_TOO_LONG: 'الرسالة أطول من {max} حرف.',
      BAN_MINUTES: 'يجب أن تكون مدة الحظر عددًا صحيحًا من الدقائق بين {min} و{max}.',
    },
    chat: {
      loading: 'جارٍ تحميل الدردشة…',
      loadError: 'تعذّر تحميل الدردشة.',
      empty: 'لا توجد رسائل بعد.',
      signIn: 'سجّل الدخول للدردشة.',
    },
    viewers: 'لا مشاهدين | مشاهد واحد | مشاهدان | {count} مشاهدين | {count} مشاهدًا | {count} مشاهد',
    reconnecting: 'جارٍ إعادة الاتصال…',
    loading: 'جارٍ التحميل…',
    nickname: 'الاسم المستعار',
    streams: 'البثوث',
    backToStreams: 'العودة إلى البثوث',
    signIn: 'تسجيل الدخول',
    signingIn: 'جارٍ تسجيل الدخول…',
    signOut: 'تسجيل الخروج',
    tryAgain: 'حاول مرة أخرى',
    cancel: 'إلغاء',
  },
};

export default ar;
