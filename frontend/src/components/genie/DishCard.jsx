import { Plus, ShieldAlert, ShieldCheck, AlertTriangle } from 'lucide-react';
import { DietaryTag } from '../ui/DietaryTag';
import { SpiceIndicator } from '../ui/SpiceIndicator';
import { Badge } from '../ui/Badge';
import { Button } from '../ui/Button';
import { formatAllergenLabel, formatINR } from '../../lib/format';

export function DishCard({ dish, onAdd, adding = false, compact = false }) {
  const safe = dish.safety?.safeForUser !== false;
  const unverified = dish.allergenInfoVerified === false;

  return (
    <div
      className={`group flex flex-col justify-between rounded-2xl border bg-card p-4 transition ${
        safe
          ? 'border-parchment hover:border-spice-300 hover:shadow-card'
          : 'border-crimson-100 bg-crimson-50/20'
      }`}
    >
      <div>
        <div className="flex items-start justify-between gap-3">
          <div className="min-w-0 flex-1">
            <div className="flex flex-wrap items-center gap-2">
              <DietaryTag dietType={dish.dietType} isJain={dish.isJain === true} />
              <SpiceIndicator level={dish.spiceLevel} showLabel={!compact} />
              {unverified ? (
                <Badge tone="warning">
                  <AlertTriangle className="h-3 w-3" />
                  Allergens unverified
                </Badge>
              ) : safe ? (
                <Badge tone="safe">
                  <ShieldCheck className="h-3 w-3" />
                  Safe
                </Badge>
              ) : (
                <Badge tone="danger">
                  <ShieldAlert className="h-3 w-3" />
                  Blocked
                </Badge>
              )}
            </div>

            <h4 className="mt-2 font-display text-base font-semibold leading-snug text-espresso">
              {dish.name}
            </h4>
            {dish.restaurantName && (
              <p className="mt-0.5 text-xs font-medium text-spice-700">
                {dish.restaurantName}
              </p>
            )}
          </div>

          {dish.imageUrl && !compact && (
            <img
              src={dish.imageUrl}
              alt={dish.name}
              className="h-16 w-16 shrink-0 rounded-xl object-cover ring-1 ring-parchment"
              loading="lazy"
            />
          )}
        </div>

        {dish.description && (
          <p className="mt-2 line-clamp-2 text-xs leading-relaxed text-muted">
            {dish.description}
          </p>
        )}

        {Array.isArray(dish.allergens) && dish.allergens.length > 0 && (
          <div className="mt-2.5 flex flex-wrap gap-1">
            {dish.allergens.map((a) => (
              <span
                key={a}
                className="rounded-md bg-cream px-2 py-0.5 text-[11px] text-walnut"
              >
                Contains {formatAllergenLabel(a)}
              </span>
            ))}
          </div>
        )}

        {!safe && dish.safety?.violations?.length > 0 && (
          <p className="mt-2 rounded-lg bg-crimson-50 px-2.5 py-1.5 text-xs text-crimson-700">
            {dish.safety.violations[0].message}
          </p>
        )}
      </div>

      <div className="mt-4 flex items-center justify-between border-t border-parchment/70 pt-3">
        <div>
          <span className="font-mono text-sm font-semibold text-espresso">
            {formatINR(dish.price)}
          </span>
          {dish.prepTimeMin && (
            <span className="ml-2 text-xs text-muted">{dish.prepTimeMin}m prep</span>
          )}
        </div>

        {onAdd && (
          <Button
            size="sm"
            variant={safe ? 'primary' : 'secondary'}
            disabled={!dish.isAvailable || !safe}
            loading={adding}
            onClick={() => onAdd(dish)}
          >
            <Plus className="h-3.5 w-3.5" />
            {!dish.isAvailable ? 'Unavailable' : safe ? 'Add' : 'Blocked'}
          </Button>
        )}
      </div>
    </div>
  );
}
