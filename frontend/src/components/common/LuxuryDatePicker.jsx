import React, { useState, useEffect, useRef, useMemo } from 'react';
import '../../styles/LuxuryDatePicker.css';

const MONTH_NAMES = [
  'January', 'February', 'March', 'April', 'May', 'June',
  'July', 'August', 'September', 'October', 'November', 'December'
];

const WEEKDAY_NAMES = ['Su', 'Mo', 'Tu', 'We', 'Th', 'Fr', 'Sa'];

/**
 * LuxuryDatePicker
 * A luxury Dark & Gold Calendar UI component replacing default browser date inputs.
 */
const LuxuryDatePicker = ({
  value = '',
  onChange,
  min = '',
  max = '',
  placeholder = 'Select Date',
  disabled = false,
  required = false,
  variant = 'input', // 'input' | 'icon-only' | 'chip'
  className = '',
  style = {},
  align = 'left', // 'left' | 'right' | 'auto'
  ariaLabel = 'Choose date',
  chipLabel = 'Pick Any Date',
  id,
  name
}) => {
  const [isOpen, setIsOpen] = useState(false);
  const containerRef = useRef(null);

  // Today string YYYY-MM-DD
  const todayStr = useMemo(() => {
    const d = new Date();
    const y = d.getFullYear();
    const m = String(d.getMonth() + 1).padStart(2, '0');
    const day = String(d.getDate()).padStart(2, '0');
    return `${y}-${m}-${day}`;
  }, []);

  // Parse current initial viewing year & month from value, min, or today
  const initialDate = useMemo(() => {
    if (value && /^\d{4}-\d{2}-\d{2}$/.test(value)) {
      const [y, m, d] = value.split('-').map(Number);
      return new Date(y, m - 1, d);
    }
    if (min && /^\d{4}-\d{2}-\d{2}$/.test(min)) {
      const [y, m, d] = min.split('-').map(Number);
      return new Date(y, m - 1, d);
    }
    return new Date();
  }, [value, min]);

  const [viewYear, setViewYear] = useState(initialDate.getFullYear());
  const [viewMonth, setViewMonth] = useState(initialDate.getMonth()); // 0-11

  // Synchronize view month/year when value changes externally
  useEffect(() => {
    if (value && /^\d{4}-\d{2}-\d{2}$/.test(value)) {
      const [y, m] = value.split('-').map(Number);
      setViewYear(y);
      setViewMonth(m - 1);
    }
  }, [value]);

  // Click outside listener to close popover
  useEffect(() => {
    const handleOutsideClick = (e) => {
      if (containerRef.current && !containerRef.current.contains(e.target)) {
        setIsOpen(false);
      }
    };

    const handleKeyDown = (e) => {
      if (e.key === 'Escape') {
        setIsOpen(false);
      }
    };

    if (isOpen) {
      document.addEventListener('mousedown', handleOutsideClick);
      document.addEventListener('keydown', handleKeyDown);
    }

    return () => {
      document.removeEventListener('mousedown', handleOutsideClick);
      document.removeEventListener('keydown', handleKeyDown);
    };
  }, [isOpen]);

  // Generate Year range for year dropdown (e.g. current year - 1 to current year + 10)
  const yearsList = useMemo(() => {
    const curY = new Date().getFullYear();
    const list = [];
    for (let y = curY - 2; y <= curY + 10; y++) {
      list.push(y);
    }
    return list;
  }, []);

  // Calendar Day Matrix generation
  const calendarDays = useMemo(() => {
    const days = [];
    const firstDayOfMonth = new Date(viewYear, viewMonth, 1);
    const lastDayOfMonth = new Date(viewYear, viewMonth + 1, 0);

    const startWeekday = firstDayOfMonth.getDay(); // 0 = Sunday
    const totalDays = lastDayOfMonth.getDate();

    // Previous month filler days
    const prevMonthLastDay = new Date(viewYear, viewMonth, 0).getDate();
    for (let i = startWeekday - 1; i >= 0; i--) {
      const pDay = prevMonthLastDay - i;
      const pMonth = viewMonth === 0 ? 11 : viewMonth - 1;
      const pYear = viewMonth === 0 ? viewYear - 1 : viewYear;
      const dateStr = `${pYear}-${String(pMonth + 1).padStart(2, '0')}-${String(pDay).padStart(2, '0')}`;
      days.push({
        dayNumber: pDay,
        dateStr,
        isCurrentMonth: false,
        isOverflow: true
      });
    }

    // Current month days
    for (let d = 1; d <= totalDays; d++) {
      const dateStr = `${viewYear}-${String(viewMonth + 1).padStart(2, '0')}-${String(d).padStart(2, '0')}`;
      days.push({
        dayNumber: d,
        dateStr,
        isCurrentMonth: true,
        isOverflow: false
      });
    }

    // Next month filler days to complete rows (up to 35 or 42 cells)
    const remaining = (7 - (days.length % 7)) % 7;
    for (let n = 1; n <= remaining; n++) {
      const nMonth = viewMonth === 11 ? 0 : viewMonth + 1;
      const nYear = viewMonth === 11 ? viewYear + 1 : viewYear;
      const dateStr = `${nYear}-${String(nMonth + 1).padStart(2, '0')}-${String(n).padStart(2, '0')}`;
      days.push({
        dayNumber: n,
        dateStr,
        isCurrentMonth: false,
        isOverflow: true
      });
    }

    return days;
  }, [viewYear, viewMonth]);

  // Navigate months
  const handlePrevMonth = () => {
    if (viewMonth === 0) {
      setViewMonth(11);
      setViewYear(prev => prev - 1);
    } else {
      setViewMonth(prev => prev - 1);
    }
  };

  const handleNextMonth = () => {
    if (viewMonth === 11) {
      setViewMonth(0);
      setViewYear(prev => prev + 1);
    } else {
      setViewMonth(prev => prev + 1);
    }
  };

  // Day selection
  const handleSelectDay = (dateStr) => {
    if (isDateDisabled(dateStr)) return;
    if (onChange) {
      onChange(dateStr);
    }
    setIsOpen(false);
  };

  // Check if date is disabled
  const isDateDisabled = (dateStr) => {
    if (min && dateStr < min) return true;
    if (max && dateStr > max) return true;
    return false;
  };

  // Quick Today button
  const handleSelectToday = () => {
    if (!isDateDisabled(todayStr)) {
      if (onChange) onChange(todayStr);
      setViewYear(new Date().getFullYear());
      setViewMonth(new Date().getMonth());
      setIsOpen(false);
    }
  };

  // Clear button
  const handleClear = (e) => {
    e.stopPropagation();
    if (onChange) onChange('');
  };

  // Formatted display text
  const displayFormattedDate = useMemo(() => {
    if (!value || !/^\d{4}-\d{2}-\d{2}$/.test(value)) return '';
    try {
      const [y, m, d] = value.split('-').map(Number);
      const dateObj = new Date(y, m - 1, d);
      return dateObj.toLocaleDateString('en-US', {
        month: 'short',
        day: 'numeric',
        year: 'numeric'
      });
    } catch {
      return value;
    }
  }, [value]);

  // Determine popover alignment
  const popoverAlignClass = align === 'right' ? 'align-right' : '';

  return (
    <div
      ref={containerRef}
      className={`luxury-datepicker-wrapper ${className}`}
      style={style}
    >
      {/* Hidden input for form submission compatibility */}
      <input
        type="hidden"
        id={id}
        name={name}
        value={value || ''}
        required={required}
      />

      {/* Trigger: Input Variant */}
      {variant === 'input' && (
        <div
          className={`luxury-datepicker-input-group ${isOpen ? 'active' : ''} ${disabled ? 'disabled' : ''}`}
          onClick={() => !disabled && setIsOpen(!isOpen)}
          role="button"
          tabIndex={disabled ? -1 : 0}
          onKeyDown={(e) => {
            if ((e.key === 'Enter' || e.key === ' ') && !disabled) {
              e.preventDefault();
              setIsOpen(!isOpen);
            }
          }}
          aria-label={ariaLabel}
          aria-expanded={isOpen}
        >
          <span className="luxury-datepicker-icon-left">
            <i className="bi bi-calendar3"></i>
          </span>
          <input
            type="text"
            readOnly
            className="luxury-datepicker-input"
            value={displayFormattedDate || value}
            placeholder={placeholder}
            disabled={disabled}
            tabIndex={-1}
          />
          <div className="luxury-datepicker-actions">
            {value && !disabled && !required && (
              <button
                type="button"
                className="luxury-datepicker-clear-btn"
                title="Clear date"
                onClick={handleClear}
              >
                <i className="bi bi-x-circle"></i>
              </button>
            )}
            <span style={{ color: '#d4af37', fontSize: '0.8rem', opacity: 0.8 }}>
              <i className={`bi bi-chevron-${isOpen ? 'up' : 'down'}`}></i>
            </span>
          </div>
        </div>
      )}

      {/* Trigger: Icon-Only Variant */}
      {variant === 'icon-only' && (
        <button
          type="button"
          className="luxury-datepicker-trigger-icon"
          onClick={() => !disabled && setIsOpen(!isOpen)}
          disabled={disabled}
          title={ariaLabel}
          aria-label={ariaLabel}
          aria-expanded={isOpen}
        >
          <i className="bi bi-calendar3"></i>
        </button>
      )}

      {/* Trigger: Chip Variant */}
      {variant === 'chip' && (
        <button
          type="button"
          className={`luxury-datepicker-trigger-chip ${isOpen || (value && value !== todayStr) ? 'active' : ''}`}
          onClick={() => !disabled && setIsOpen(!isOpen)}
          disabled={disabled}
          title={ariaLabel}
          aria-label={ariaLabel}
          aria-expanded={isOpen}
        >
          <i className="bi bi-calendar3"></i>
          <span>{displayFormattedDate || chipLabel}</span>
          <i className={`bi bi-chevron-${isOpen ? 'up' : 'down'} ms-1`} style={{ fontSize: '0.7rem' }}></i>
        </button>
      )}

      {/* Dropdown Calendar Popover */}
      {isOpen && (
        <div className={`luxury-calendar-popover ${popoverAlignClass}`} role="dialog" aria-modal="true">
          {/* Header: Month & Year Selector + Prev/Next Buttons */}
          <div className="luxury-calendar-header">
            <button
              type="button"
              className="luxury-calendar-nav-btn"
              onClick={handlePrevMonth}
              title="Previous Month"
            >
              <i className="bi bi-chevron-left"></i>
            </button>

            <div className="luxury-calendar-title-group">
              <select
                className="luxury-calendar-month-select"
                value={viewMonth}
                onChange={(e) => setViewMonth(Number(e.target.value))}
                aria-label="Select month"
              >
                {MONTH_NAMES.map((mName, idx) => (
                  <option key={mName} value={idx}>
                    {mName}
                  </option>
                ))}
              </select>

              <select
                className="luxury-calendar-year-select"
                value={viewYear}
                onChange={(e) => setViewYear(Number(e.target.value))}
                aria-label="Select year"
              >
                {yearsList.map((yr) => (
                  <option key={yr} value={yr}>
                    {yr}
                  </option>
                ))}
              </select>
            </div>

            <button
              type="button"
              className="luxury-calendar-nav-btn"
              onClick={handleNextMonth}
              title="Next Month"
            >
              <i className="bi bi-chevron-right"></i>
            </button>
          </div>

          {/* Weekday Labels */}
          <div className="luxury-calendar-weekdays">
            {WEEKDAY_NAMES.map((w) => (
              <span key={w} className="luxury-calendar-weekday">
                {w}
              </span>
            ))}
          </div>

          {/* Days Grid */}
          <div className="luxury-calendar-grid">
            {calendarDays.map(({ dayNumber, dateStr, isOverflow }) => {
              const isSelected = value === dateStr;
              const isToday = todayStr === dateStr;
              const disabledDay = isDateDisabled(dateStr);

              let dayClasses = 'luxury-calendar-day';
              if (isOverflow) dayClasses += ' overflow';
              if (isSelected) dayClasses += ' selected';
              if (isToday) dayClasses += ' today';
              if (disabledDay) dayClasses += ' disabled';

              return (
                <button
                  key={dateStr}
                  type="button"
                  className={dayClasses}
                  disabled={disabledDay}
                  onClick={() => handleSelectDay(dateStr)}
                  title={disabledDay ? 'Date unavailable' : dateStr}
                >
                  {dayNumber}
                </button>
              );
            })}
          </div>

          {/* Footer Controls */}
          <div className="luxury-calendar-footer">
            <button
              type="button"
              className="luxury-calendar-quick-btn"
              onClick={handleSelectToday}
              disabled={isDateDisabled(todayStr)}
            >
              Today
            </button>

            <button
              type="button"
              className="luxury-calendar-close-btn"
              onClick={() => setIsOpen(false)}
            >
              Close
            </button>
          </div>
        </div>
      )}
    </div>
  );
};

export default LuxuryDatePicker;
