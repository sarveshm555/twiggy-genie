import { Plus, ShieldAlert, ShieldCheck, AlertTriangle, Star } from 'lucide-react';
import { DietaryTag } from '../ui/DietaryTag';
import { SpiceIndicator } from '../ui/SpiceIndicator';
import { Badge } from '../ui/Badge';
import { Button } from '../ui/Button';
import { TiltCard } from '../ui/TiltCard';
import { getDishImage } from '../../lib/foodMedia';
import { formatAllergenLabel, formatINR } from '../../lib/format';

export function DishCard({ dish, onAdd, adding = false, compact = false }) {
  const safe = dish.safety?.safeForUser !== false;
  const unverified = dish.allergenInfoVerified === false;
  const dishImg = getDishImage(dish);

  return (
    <TiltCard disabled={compact || !safe} maxTilt={5}>
      <div
        className={`group flex h-full flex-col justify-between overflow-hidden rounded-2xl border backdrop-blur-xl transition duration-300 ${
          safe
            ? 'border-white/[0.08] bg-surface/85 shadow-card hover:border-flame-500/40'
            : 'border-danger-500/30 bg-danger-500/[0.06] opacity-85'
        }`}
      >
        {!compact && (
          <div className="relative h-36 w-full overflow-hidden bg-elevated">
            <img
              src={dishImg}
              alt={dish.name}
              loading="lazy"
              className={`h-full w-full object-cover transition duration-500 ${
                safe ? 'group-hover:scale-105' : 'grayscale-[45%]'
              }`}
            />
            <div className="absolute inset-0 bg-gradient-to-t from-surface via-surface/35 to-transparent" />

            <div className="absolute left-3 right-3 top-3 flex items-center justify-between gap-2">
              <div className="flex items-center gap-1.5 rounded-full border border-white/15 bg-black/65 px-2.5 py-1 backdrop-blur-md">
                <DietaryTag dietType={dish.dietType} isJain={dish.isJain === true} />
              </div>
              {dish.rating > 0 && (
                <span className="inline-flex items-center gap-1 rounded-full border border-white/15 bg-black/65 px-2 py-0.5 font-mono text-[11px] font-bold text-amber-400 backdrop-blur-md">
                  <Star className="h-3 w-3 fill-amber-400 text-amber-400" />
                  {Number(dish.rating).toFixed(1)}
                </span>
              )}
            </div>
          </div>
        )}

        <div className="flex flex-1 flex-col justify-between p-4">
          <div>
            <div className="flex flex-wrap items-center gap-2">
              {compact && <DietaryTag dietType={dish.dietType} isJain={dish.isJain === true} />}
              <SpiceIndicator level={dish.spiceLevel} showLabel={!compact} />
              {unverified ? (
                <Badge tone="warning">
                  <AlertTriangle className="h-3 w-3" />
                  Unverified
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

            <div className="mt-2 flex items-start justify-between gap-2.5">
              <div className="min-w-0 flex-1">
                <h4 className="font-display text-base font-semibold leading-snug text-white">
                  {dish.name}
                </h4>
                {dish.restaurantName && (
                  <p className="mt-0.5 text-xs font-medium text-amber-400">
                    {dish.restaurantName}
                  </p>
                )}
              </div>
              {compact && (
                <img
                  src={dishImg}
                  alt={dish.name}
                  loading="lazy"
                  className="h-12 w-12 shrink-0 rounded-xl object-cover ring-1 ring-white/15"
                />
              )}
            </div>

            {dish.description && (
              <p className="mt-1.5 line-clamp-2 text-xs leading-relaxed text-muted">
                {dish.description}
              </p>
            )}

            {Array.isArray(dish.allergens) && dish.allergens.length > 0 && (
              <div className="mt-2.5 flex flex-wrap gap-1">
                {dish.allergens.map((a) => (
                  <span
                    key={a}
                    className="rounded-md border border-white/10 bg-elevated px-2 py-0.5 text-[10px] font-medium text-muted"
                  >
                    Contains {formatAllergenLabel(a)}
                  </span>
                ))}
              </div>
            )}

            {!safe && dish.safety?.violations?.length > 0 && (
              <p className="mt-2.5 rounded-xl border border-danger-500/30 bg-danger-500/10 px-2.5 py-1.5 text-[11px] leading-snug text-danger-400">
                {dish.safety.violations[0].message}
              </p>
            )}
          </div>

          <div className="mt-4 flex items-center justify-between border-t border-white/[0.08] pt-3">
            <div>
              <span className="font-mono text-sm font-bold text-white">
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
      </div>
    </TiltCard>
  );
}
