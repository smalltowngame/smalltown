import type { RoomNotification } from '../types/game';
import type { Dictionary } from '../i18n/translations';

interface NotificationModalProps {
  notification: RoomNotification | null;
  onConfirm: () => void;
  t: Dictionary;
}

export function NotificationModal({ notification, onConfirm, t }: NotificationModalProps) {
  if (!notification) return null;

  return (
    <div
      role="alertdialog"
      aria-modal="true"
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/55 p-4 backdrop-blur-sm"
    >
      <div className="w-full max-w-sm rounded-2xl border border-[#78af00]/40 bg-white p-5 shadow-2xl">
        {notification.title ? (
          <h2 className="m-0 mb-2 text-lg font-extrabold text-[#1c2816]">
            {notification.title}
          </h2>
        ) : null}
        <p className="m-0 whitespace-pre-line text-sm leading-relaxed text-[#33402a]">
          {notification.body}
        </p>
        <div className="mt-5 flex justify-end">
          <button
            type="button"
            onClick={onConfirm}
            className="h-10 cursor-pointer rounded-xl border border-[#375f00] bg-[#5f9600] px-5 text-sm font-bold text-white shadow-sm transition hover:bg-[#4e7e00]"
          >
            {t.ok}
          </button>
        </div>
      </div>
    </div>
  );
}
