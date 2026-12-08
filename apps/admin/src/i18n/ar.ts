import type { Translation } from '@encore/i18n';
import type { en } from './en';

const ar: Translation<typeof en> = {
  admin: {
    brand: 'Encore · الإدارة',
    nav: { label: 'الرئيسية', transactions: 'المعاملات' },
    login: {
      title: 'تسجيل دخول المشرف',
      accessCode: 'رمز الوصول',
      missing: 'أدخل اسم المشرف المستعار ورمز الوصول.',
      wrong: 'اسم المشرف المستعار أو رمز الوصول غير صحيح.',
    },
    moderate: {
      feed: 'رسائل الدردشة',
      delete: 'حذف',
      deleteLabel: 'حذف رسالة {name}',
      ban: 'حظر',
      banLabel: 'حظر {name}',
      banFor: 'حظر {name} لمدة',
      duration: 'مدة الحظر',
      minutes: 'لا دقائق | دقيقة واحدة | دقيقتان | {count} دقائق | {count} دقيقة | {count} دقيقة',
      hours: 'لا ساعات | ساعة واحدة | ساعتان | {count} ساعات | {count} ساعة | {count} ساعة',
      banned: '{name} محظور حتى {time}.',
      someone: 'المستخدم',
    },
    transactions: {
      title: 'معاملات الهدايا',
      table: 'معاملات الهدايا، الأحدث أولًا',
      stream: 'البث',
      allStreams: 'كل البثوث',
      sender: 'المرسل',
      senderPlaceholder: 'يبدأ الاسم المستعار بـ…',
      count:
        'لا معاملات | معاملة واحدة | معاملتان | {count} معاملات | {count} معاملة | {count} معاملة',
      empty: 'لا توجد معاملات تطابق هذه المرشحات.',
      columns: {
        time: 'الوقت',
        stream: 'البث',
        sender: 'المرسل',
        gift: 'الهدية',
        coins: 'العملات',
      },
    },
  },
};

export default ar;
