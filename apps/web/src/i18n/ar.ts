import type { Translation } from '@encore/i18n';
import type { en } from './en';

const ar: Translation<typeof en> = {
  web: {
    login: {
      title: 'تسجيل الدخول',
      intro: 'اختر اسمًا مستعارًا. تبدأ الأسماء الجديدة بـ {coins}.',
    },
    stream: {
      live: 'مباشر',
      offline: 'غير متصل',
      blocked: {
        offline: 'هذا البث غير متصل.',
        banned: 'أنت محظور من الدردشة حتى {time}.',
        reconnecting: 'جارٍ إعادة الاتصال… الإرسال متوقف مؤقتًا.',
      },
    },
    chat: {
      region: 'الدردشة',
      label: 'الرسالة',
      placeholder: 'اكتب رسالة',
      send: 'إرسال',
      unread:
        'لا رسائل جديدة ↓ | رسالة جديدة واحدة ↓ | رسالتان جديدتان ↓ | {count} رسائل جديدة ↓ | {count} رسالة جديدة ↓ | {count} رسالة جديدة ↓',
      unreadLabel: 'رسائل جديدة',
      unreadAnnouncement:
        'لا رسائل جديدة | رسالة جديدة واحدة | رسالتان جديدتان | {count} رسائل جديدة | {count} رسالة جديدة | {count} رسالة جديدة',
      empty: 'لا توجد رسائل بعد. قل مرحبًا!',
    },
    gifts: {
      title: 'أرسل هدية',
      notEnough: 'لا توجد عملات كافية لـ {gift}.',
      signIn: 'سجّل الدخول لإرسال الهدايا.',
    },
    leaderboard: {
      title: 'أكبر الداعمين',
      empty: 'لا توجد هدايا بعد. كن الأول!',
    },
  },
};

export default ar;
