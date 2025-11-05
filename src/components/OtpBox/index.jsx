import React, { useEffect, useRef, useState } from 'react';

const OtpInput = ({ length = 6, onChange = () => {} }) => {
  const [otp, setOtp] = useState(() => new Array(length).fill(''));
  const inputsRef = useRef([]);

  useEffect(() => {
    onChange(otp.join(''));
  }, [otp, onChange]);

  const focusInput = (index) => {
    const el = inputsRef.current[index];
    if (el) el.focus();
  };

  const handleChange = (e, index) => {
    const raw = e.target.value || '';
    const value = raw.replace(/[^0-9]/g, ''); // keep digits only
    if (!value) {
      setOtp((prev) => {
        const next = [...prev];
        next[index] = '';
        return next;
      });
      return;
    }

    // If user pasted multiple digits, spread them
    if (value.length > 1) {
      const next = [...otp];
      let i = index;
      for (const ch of value) {
        if (i >= length) break;
        next[i] = ch;
        i += 1;
      }
      setOtp(next);
      // focus the next empty
      const nextIndex = Math.min(length - 1, index + value.length);
      focusInput(nextIndex);
      return;
    }

    // single digit
    setOtp((prev) => {
      const next = [...prev];
      next[index] = value;
      return next;
    });
    if (index < length - 1) focusInput(index + 1);
  };

  const handleKeyDown = (e, index) => {
    const key = e.key;
    if (key === 'Backspace' || key === 'Delete') {
      e.preventDefault();
      setOtp((prev) => {
        const next = [...prev];
        if (next[index]) {
          next[index] = '';
          return next;
        }
        // move back
        if (index > 0) {
          next[index - 1] = '';
          focusInput(index - 1);
        }
        return next;
      });
      return;
    }

    if (key === 'ArrowLeft' && index > 0) {
      e.preventDefault();
      focusInput(index - 1);
      return;
    }
    if (key === 'ArrowRight' && index < length - 1) {
      e.preventDefault();
      focusInput(index + 1);
      return;
    }
  };

  const handlePaste = (e, index) => {
    e.preventDefault();
    const paste = (e.clipboardData || window.clipboardData).getData('text') || '';
    const digits = paste.replace(/\D/g, '');
    if (!digits) return;
    const next = [...otp];
    let i = index;
    for (const ch of digits) {
      if (i >= length) break;
      next[i] = ch;
      i += 1;
    }
    setOtp(next);
    const nextIndex = Math.min(length - 1, index + digits.length - 1);
    focusInput(nextIndex + 1 <= length - 1 ? nextIndex + 1 : nextIndex);
  };

  return (
    <div style={{ display: 'flex', gap: 8 }}>
      {otp.map((value, idx) => (
        <input
          key={idx}
          ref={(el) => (inputsRef.current[idx] = el)}
          inputMode="numeric"
          pattern="[0-9]*"
          type="text"
          maxLength={1}
          value={value}
          onChange={(e) => handleChange(e, idx)}
          onKeyDown={(e) => handleKeyDown(e, idx)}
          onPaste={(e) => handlePaste(e, idx)}
          aria-label={`OTP digit ${idx + 1}`}
          style={{
            width: 48,
            height: 48,
            textAlign: 'center',
            fontSize: 18,
            borderRadius: 8,
            border: '1px solid rgba(0,0,0,0.12)',
            outline: 'none'
          }}
        />
      ))}
    </div>
  );
};

export default OtpInput;
