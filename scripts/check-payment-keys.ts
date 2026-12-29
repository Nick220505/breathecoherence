import { getMisplacedPaymentKeys } from '../src/lib/payment-keys';

const problems = getMisplacedPaymentKeys(process.env);

if (problems.length > 0) {
  console.error(
    `The deployment stops here, because these payment keys belong to another environment:\n${problems
      .map((problem) => `- ${problem}`)
      .join('\n')}`,
  );
  process.exitCode = 1;
}
