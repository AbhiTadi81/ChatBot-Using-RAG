import React, { useRef, useEffect } from 'react';

const OTPInput = ({ value = ['', '', '', ''], onChange, disabled = false, error = false }) => {
  const inputRefs = useRef([]);

  useEffect(() => {
    if (inputRefs.current[0] && !disabled) {
      inputRefs.current[0].focus();
    }
  }, [disabled]);

  const handleChange = (e, index) => {
    const val = e.target.value;
    const digit = val.replace(/[^0-9]/g, '').slice(-1);

    const newOtp = [...value];
    newOtp[index] = digit;
    onChange(newOtp);

    if (digit && index < 3) {
      inputRefs.current[index + 1]?.focus();
    }
  };

  const handleKeyDown = (e, index) => {
    if (e.key === 'Backspace') {
      if (!value[index] && index > 0) {
        inputRefs.current[index - 1]?.focus();
      }
    } else if (e.key === 'ArrowLeft' && index > 0) {
      inputRefs.current[index - 1]?.focus();
    } else if (e.key === 'ArrowRight' && index < 3) {
      inputRefs.current[index + 1]?.focus();
    }
  };

  const handlePaste = (e) => {
    e.preventDefault();
    const pasted = e.clipboardData.getData('text').replace(/[^0-9]/g, '').slice(0, 4);
    if (!pasted) return;

    const newOtp = ['', '', '', ''];
    for (let i = 0; i < pasted.length; i++) {
      newOtp[i] = pasted[i];
    }
    onChange(newOtp);

    const focusIndex = Math.min(pasted.length, 3);
    inputRefs.current[focusIndex]?.focus();
  };

  return (
    <div
      className="flex items-center justify-center gap-2.5 sm:gap-3.5 my-5 sm:my-6"
      role="group"
      aria-label="4-digit verification code"
    >
      {[0, 1, 2, 3].map((idx) => (
        <input
          key={idx}
          ref={(el) => (inputRefs.current[idx] = el)}
          type="text"
          inputMode="numeric"
          pattern="[0-9]*"
          autoComplete={idx === 0 ? 'one-time-code' : 'off'}
          maxLength={1}
          value={value[idx] || ''}
          onChange={(e) => handleChange(e, idx)}
          onKeyDown={(e) => handleKeyDown(e, idx)}
          onPaste={handlePaste}
          disabled={disabled}
          aria-label={`Digit ${idx + 1}`}
          className={`w-12 h-14 sm:w-14 sm:h-16 text-center text-xl sm:text-2xl font-black rounded-2xl border transition-all outline-none ${
            error
              ? 'border-rose-400 bg-rose-50 text-rose-600 ring-2 ring-rose-500/15'
              : value[idx]
              ? 'border-brand-blue bg-white text-brand-blue shadow-2xs ring-2 ring-brand-blue/10'
              : 'border-brand-iceBorder bg-brand-iceLight text-slate-900 focus:border-brand-blue focus:bg-white focus:ring-2 focus:ring-brand-blue/20'
          }`}
        />
      ))}
    </div>
  );
};

export default OTPInput;
