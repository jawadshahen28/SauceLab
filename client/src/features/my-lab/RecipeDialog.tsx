import { useEffect, useRef, type ReactNode } from 'react';
import { useTranslation } from 'react-i18next';
import './my-lab.css';
export function RecipeDialog({ title, onClose, children }: {
    title: string;
    onClose: () => void;
    children: ReactNode;
}) { const ref = useRef<HTMLDialogElement>(null); const { t } = useTranslation(); useEffect(() => { const element = ref.current; element?.showModal(); return () => element?.close(); }, []); return <dialog ref={ref} className="ml-dialog" aria-labelledby="ml-dialog-title" onCancel={onClose}><header><h2 id="ml-dialog-title">{title}</h2><button type="button" onClick={onClose} aria-label={t('myLab.close')}>?</button></header>{children}</dialog>; }
