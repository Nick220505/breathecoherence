import {
  InputOTP,
  InputOTPGroup,
  InputOTPSlot,
} from '@/components/ui/input-otp';
import { VERIFICATION_CODE_LENGTH } from '@/features/auth/constants';

interface CodeInputProps extends Omit<
  React.ComponentProps<'input'>,
  'value' | 'onChange'
> {
  value: string;
  onChange: (code: string) => void;
}

export function CodeInput(props: Readonly<CodeInputProps>) {
  const slots = Array.from(
    { length: VERIFICATION_CODE_LENGTH },
    (_, index) => index,
  );

  return (
    <InputOTP {...props} maxLength={VERIFICATION_CODE_LENGTH}>
      <InputOTPGroup>
        {slots.map((index) => (
          <InputOTPSlot key={index} index={index} />
        ))}
      </InputOTPGroup>
    </InputOTP>
  );
}
