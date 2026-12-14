import { useId, useState, type FormEvent } from 'react';
import { useTranslation } from 'react-i18next';
import { recipeDetailsSchema } from '@saucelab/shared';

type Details = { name: string; description: string; scope: 'personal' | 'restaurant' };
export function RecipeForm({ initial, restaurant, onSubmit, busy }: { initial?: Details; restaurant: boolean; onSubmit: (value: Details) => void; busy: boolean }) {
  const { t } = useTranslation();
  const id = useId();
  const [name, setName] = useState(initial?.name ?? '');
  const [description, setDescription] = useState(initial?.description ?? '');
  const [scope, setScope] = useState<Details['scope']>(initial?.scope ?? 'personal');
  function submit(event: FormEvent) {
    event.preventDefault();
    const parsed = recipeDetailsSchema.safeParse({ name, description, scope });
    if (parsed.success) onSubmit(parsed.data);
  }
  return <form onSubmit={submit}>
    <div className="ml-field">
      <label htmlFor={id+'-name'}>{t('myLab.name')}</label>
      <input id={id+'-name'} required maxLength={120} value={name} onChange={event => setName(event.target.value)} />
    </div>
    <div className="ml-field">
      <label htmlFor={id+'-description'}>{t('myLab.description')}</label>
      <textarea id={id+'-description'} maxLength={1200} value={description} onChange={event => setDescription(event.target.value)} />
    </div>
    {restaurant && <div className="ml-field">
      <label htmlFor={id+'-scope'}>{t('myLab.scope')}</label>
      <select id={id+'-scope'} value={scope} onChange={event => setScope(event.target.value as Details['scope'])}>
        <option value="personal">{t('myLab.personal')}</option>
        <option value="restaurant">{t('myLab.restaurant')}</option>
      </select>
    </div>}
    <button disabled={busy} type="submit">{t(busy ? 'myLab.loading' : 'myLab.save')}</button>
  </form>;
}
