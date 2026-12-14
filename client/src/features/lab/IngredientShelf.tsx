import { useState } from 'react';
import { Check, ChevronDown, Search, X } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { ingredientKey, normalizeSearch } from '@saucelab/shared';
import { useMixture } from './mixtureContext';
import { IngredientVisual } from './IngredientVisual';
import { useIngredientName } from './ingredientName';
import { QuantityControls } from './QuantityControls';
import type { LabIngredient } from './ingredients';

type ShelfCategory = 'progress' | 'spices' | 'extras';

export function IngredientShelf({
  selected,
  onSelect,
  onCommit,
  disabled = false,
}: {
  selected: string | null;
  onSelect: (ingredient: LabIngredient) => void;
  onCommit: (grams: number) => void;
  disabled?: boolean;
}) {
  const { t, i18n } = useTranslation();
  const name = useIngredientName();
  const { ingredients, history, ready } = useMixture();
  const [category, setCategory] = useState<ShelfCategory>('progress');
  const [query, setQuery] = useState('');
  const [expanded, setExpanded] = useState(false);
  const selectedIngredient = ingredients.find((item) => item.key === selected);
  const normalizedQuery = normalizeSearch(query);
  const visible = ingredients.filter((item) => {
    const matchesCategory = category === 'progress'
      ? item.sourceType === 'progress-product'
      : item.category === (category === 'spices' ? 'spice' : 'extra-ingredient');
    const searchable = item.product
      ? [...Object.values(item.product.names), item.product.brand].join(' ')
      : name(item);
    return matchesCategory && normalizeSearch(searchable).includes(normalizedQuery);
  });
  const format = (value: number) => new Intl.NumberFormat(i18n.resolvedLanguage, { maximumFractionDigits: 2 }).format(value);

  function choose(ingredient: LabIngredient) {
    if (ingredient.sourceType === 'supporting-ingredient') {
      setCategory(ingredient.category === 'spice' ? 'spices' : 'extras');
    }
    onSelect(ingredient);
  }

  return (
    <section className="lab-shelf" id="lab-shelf" aria-labelledby="lab-shelf-title">
      <div className="lab-panel-heading">
        <span className="lab-step">01</span>
        <div>
          <p className="eyebrow">{t('lab.selectStep')}</p>
          <h2 id="lab-shelf-title">{t('lab.shelfTitle')}</h2>
        </div>
      </div>

      <div className="lab-categories" role="group" aria-label={t('lab.categories')}>
        {(['progress', 'spices', 'extras'] as const).map((key) => (
          <button key={key} type="button" aria-pressed={category === key} onClick={() => setCategory(key)}>
            {t(`lab.categoriesLabels.${key}`)}
          </button>
        ))}
      </div>

      <div className="lab-search">
        <Search size={15} aria-hidden="true" />
        <input
          type="search"
          aria-label={t('lab.search')}
          placeholder={t('lab.search')}
          value={query}
          onChange={(event) => {
            setQuery(event.target.value);
            setExpanded(false);
          }}
          maxLength={200}
        />
        {query && (
          <button type="button" aria-label={t('lab.clearSearch')} onClick={() => setQuery('')}>
            <X size={14} />
          </button>
        )}
      </div>

      {category !== 'progress' && <p className="lab-proposed-note">{t('lab.proposed')}</p>}

      <div className={`bottle-shelf${expanded ? ' is-expanded' : ''}`} aria-label={t('lab.shelfTitle')} tabIndex={0}>
        {visible.map((ingredient) => {
          const entry = history.present.entries.find((item) => ingredientKey(item) === ingredient.key);
          return (
            <button
              type="button"
              key={ingredient.key}
              className={`shelf-ingredient${selected === ingredient.key ? ' is-selected' : ''}`}
              aria-label={t('lab.selectIngredient', { name: name(ingredient) })}
              aria-pressed={selected === ingredient.key}
              disabled={!ready}
              onClick={() => choose(ingredient)}
              data-ingredient={ingredient.key}
            >
              {selected === ingredient.key && <Check className="shelf-check" size={17} aria-hidden="true" />}
              <IngredientVisual ingredient={ingredient} />
              <span className="shelf-name">{name(ingredient)}</span>
              {entry && (
                <span className="shelf-amount">
                  {t('lab.inBowl', { amount: format(entry.grams) })}
                </span>
              )}
            </button>
          );
        })}
        {!visible.length && <p className="lab-shelf-empty">{t('lab.noIngredients')}</p>}
      </div>

      {category === 'progress' && visible.length > 3 && (
        <button
          className="lab-more-ingredients"
          type="button"
          aria-label={t(expanded ? 'lab.showFewerIngredients' : 'lab.addMoreIngredients')}
          aria-expanded={expanded}
          onClick={() => setExpanded((value) => !value)}
        >
          <span>{t(expanded ? 'lab.showFewerIngredients' : 'lab.addMoreIngredients')}</span>
          <small>{visible.length}</small>
          <ChevronDown size={16} aria-hidden="true" />
        </button>
      )}

      {selectedIngredient && (
        <div className="lab-shelf-quantity">
          <div className="lab-selected-label">
            <IngredientVisual ingredient={selectedIngredient} />
            <div>
              <span>{t('lab.selectedIngredient')}</span>
              <strong>{name(selectedIngredient)}</strong>
            </div>
          </div>
          <QuantityControls
            key={selectedIngredient.key}
            ingredient={selectedIngredient}
            submitLabel={t('lab.addToBowl')}
            disabled={disabled || !ready}
            onCommit={onCommit}
          />
        </div>
      )}

      {category === 'progress' && (
        <div className="lab-supporting-panels">
          {(['spices', 'extras'] as const).map((group) => {
            const supporting = ingredients.filter((item) => item.category === (group === 'spices' ? 'spice' : 'extra-ingredient'));
            if (!supporting.length) return null;
            return (
              <details className="lab-supporting-panel" key={group}>
                <summary>
                  <IngredientVisual ingredient={supporting[0]!} />
                  <span>
                    <strong>{t(`lab.categoriesLabels.${group}`)}</strong>
                    <small>{t('lab.supportingSummary', { count: supporting.length })}</small>
                  </span>
                  <ChevronDown size={16} aria-hidden="true" />
                </summary>
                <p>{t('lab.proposed')}</p>
                <div className="lab-supporting-options">
                  {supporting.map((ingredient) => (
                    <button
                      type="button"
                      key={ingredient.key}
                      className={selected === ingredient.key ? 'is-selected' : ''}
                      aria-pressed={selected === ingredient.key}
                      disabled={!ready}
                      onClick={() => choose(ingredient)}
                    >
                      <IngredientVisual ingredient={ingredient} />
                      <span>{name(ingredient)}</span>
                    </button>
                  ))}
                </div>
              </details>
            );
          })}
        </div>
      )}

      <p className="lab-shelf-footer">{t(category === 'progress' ? 'lab.originalProducts' : 'lab.proposedFooter')}</p>
    </section>
  );
}
