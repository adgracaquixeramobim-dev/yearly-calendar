import React from 'react';
import { DEFAULT_CALENDAR_YEAR } from '../../config';

interface YearSelectProps {
  id: string;
  year: number;
  onChange: (year: number) => void;
}

const YearSelect: React.FC<YearSelectProps> = ({ id, year, onChange }) => {
  const first = Math.min(new Date().getFullYear(), DEFAULT_CALENDAR_YEAR) - 1;
  const years = Array.from({ length: 8 }, (_, index) => first + index);
  if (!years.includes(year)) years.push(year);
  years.sort((a, b) => a - b);

  return (
    <div className="year-selector">
      <label htmlFor={id}>Ano</label>
      <select
        id={id}
        value={year}
        onChange={(event) => onChange(Number(event.target.value))}
        className="form-control-small"
      >
        {years.map((option) => (
          <option key={option} value={option}>
            {option}
          </option>
        ))}
      </select>
    </div>
  );
};

export default YearSelect;
