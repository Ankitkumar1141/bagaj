import { randomUUID } from "node:crypto";
import { hashPassword } from "better-auth/crypto";

export async function passwordSql(email: string, password: string): Promise<string> {
  if (password.length < 8 || password.length > 128)
    throw new Error("Password must be 8 to 128 characters.");
  const quote = (value: string) => `'${value.replaceAll("'", "''")}'`;
  const address = quote(email.toLowerCase());
  const hash = quote(await hashPassword(password));
  const now = quote(new Date().toISOString());
  return `INSERT OR REPLACE INTO account(id,accountId,providerId,userId,password,createdAt,updatedAt) SELECT COALESCE((SELECT id FROM account WHERE userId=user.id AND providerId='credential'),${quote(randomUUID())}), user.id,'credential',user.id,${hash},${now},${now} FROM user WHERE email=${address} RETURNING userId;\nDELETE FROM session WHERE userId=(SELECT id FROM user WHERE email=${address});`;
}
