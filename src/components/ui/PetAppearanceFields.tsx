import React from 'react';
import { PET_COLORS, AGE_GROUPS, AgeGroup } from '../../types/amigo';
import { Check } from 'lucide-react';

interface PetAppearanceFieldsProps {
  headColor: string[];
  onChangeHeadColor: (colors: string[]) => void;
  bodyColor: string[];
  onChangeBodyColor: (colors: string[]) => void;
  ageGroup: AgeGroup;
  onChangeAgeGroup: (ageGroup: AgeGroup) => void;
  ageGroupHint?: string;
}

const COLOR_SWATCH_CLASSES: Record<string, string> = {
  Blanco: 'bg-white border border-slate-300',
  Negro: 'bg-slate-900 border border-slate-900',
  Marrón: 'bg-amber-900 border border-amber-950',
  Canela: 'bg-amber-400 border border-amber-500',
  Gris: 'bg-slate-400 border border-slate-500',
  Atigrado: 'bg-gradient-to-tr from-amber-900 via-amber-500 to-slate-800 border border-amber-800',
  Naranja: 'bg-orange-500 border border-orange-600',
};

const ColorChipGroup: React.FC<{
  label: string;
  selected: string[];
  onChange: (next: string[]) => void;
}> = ({ label, selected, onChange }) => {
  const toggleColor = (color: string) => {
    if (selected.includes(color)) {
      onChange(selected.filter((c) => c !== color));
    } else if (selected.length < 2) {
      onChange([...selected, color]);
    }
  };

  return (
    <div>
      <div className="flex items-center justify-between mb-1.5">
        <label className="text-xs font-bold text-slate-700">{label}</label>
        <span
          className={`text-[11px] font-extrabold px-2 py-0.5 rounded-full tabular-nums ${
            selected.length === 2
              ? 'bg-amber-100 text-amber-800 border border-amber-300'
              : 'bg-slate-100 text-slate-600'
          }`}
        >
          {selected.length}/2
        </span>
      </div>
      <div className="flex flex-wrap gap-1.5">
        {PET_COLORS.map((color) => {
          const isSelected = selected.includes(color);
          const isDisabled = !isSelected && selected.length >= 2;
          return (
            <button
              key={color}
              type="button"
              disabled={isDisabled}
              onClick={() => toggleColor(color)}
              className={`inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-xl text-xs font-bold border transition-all ${
                isSelected
                  ? 'bg-amber-100 border-amber-500 text-amber-950 shadow-sm'
                  : isDisabled
                  ? 'bg-slate-50 border-slate-200 text-slate-400 opacity-45 cursor-not-allowed'
                  : 'bg-white border-amber-200/80 text-slate-700 hover:border-amber-400 hover:bg-amber-50/50'
              }`}
            >
              <span className={`w-3 h-3 rounded-full shrink-0 ${COLOR_SWATCH_CLASSES[color] || 'bg-slate-300'}`} />
              <span>{color}</span>
              {isSelected && <Check className="w-3 h-3 text-amber-700 shrink-0" />}
            </button>
          );
        })}
      </div>
    </div>
  );
};

export const PetAppearanceFields: React.FC<PetAppearanceFieldsProps> = ({
  headColor,
  onChangeHeadColor,
  bodyColor,
  onChangeBodyColor,
  ageGroup,
  onChangeAgeGroup,
  ageGroupHint,
}) => {
  return (
    <div className="space-y-4">
      <div>
        <label className="block text-xs font-bold text-slate-700 mb-1.5">
          Franja Etaria
        </label>
        <select
          value={ageGroup}
          onChange={(e) => onChangeAgeGroup(e.target.value as AgeGroup)}
          className="w-full bg-slate-50 border border-amber-200 rounded-2xl px-4 py-3 text-xs text-slate-900 focus:outline-none focus:border-amber-500 font-semibold"
        >
          {AGE_GROUPS.map((group) => (
            <option key={group} value={group}>
              {group}
            </option>
          ))}
        </select>
        {ageGroupHint && (
          <p className="text-[11px] text-amber-800/80 font-medium mt-1">{ageGroupHint}</p>
        )}
      </div>

      <ColorChipGroup
        label="Colores de Cabeza (máx. 2)"
        selected={headColor}
        onChange={onChangeHeadColor}
      />

      <ColorChipGroup
        label="Colores de Cuerpo (máx. 2)"
        selected={bodyColor}
        onChange={onChangeBodyColor}
      />
    </div>
  );
};
