import { useEffect, useState } from 'react';

// دور المشرف الحالي: owner (كل الصلاحيات) | messages (الرسائل فقط) | viewer (عرض فقط)
let role = 'owner';
const subs = new Set();
export const setRole = (r) => { role = r || 'viewer'; subs.forEach((f) => f()); };
export const ROLES = { owner: 'مالك', messages: 'رسائل', viewer: 'مشاهدة' };
export const ROLE_HINT = {
  owner: 'كل الصلاحيات: الطلاب والعلامات والمشرفون والتراجع.',
  messages: 'يرسل الرسائل والقوالب ويشاهد الباقي فقط.',
  viewer: 'مشاهدة فقط بلا أي تعديل.',
};
export function useRole() {
  const [, tick] = useState(0);
  useEffect(() => { const f = () => tick((n) => n + 1); subs.add(f); return () => subs.delete(f); }, []);
  return { role, isOwner: role === 'owner', canMessage: role === 'owner' || role === 'messages' };
}
