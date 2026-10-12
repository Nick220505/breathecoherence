import { compare } from 'bcryptjs';
import NextAuth from 'next-auth';
import CredentialsProvider from 'next-auth/providers/credentials';

import {
  EmailNotVerifiedError,
  InvalidCredentialsError,
} from '@/features/auth/errors';
import { loginSchema } from '@/features/auth/validators';
import { userService } from '@/features/users/service';
import type { UserRole } from '@/features/users/schema';

declare module 'next-auth' {
  interface Session {
    user: {
      id: string;
      email: string;
      name: string;
      role: UserRole;
    };
  }

  interface User {
    id: string;
    email: string;
    name: string;
    role: UserRole;
  }
}

declare module '@auth/core/jwt' {
  interface JWT {
    id: string;
    role: UserRole;
  }
}

export const { handlers, auth, signIn, signOut } = NextAuth({
  secret: process.env.NEXTAUTH_SECRET,
  session: {
    strategy: 'jwt',
    maxAge: 172800,
  },
  pages: {
    signIn: '/login',
    signOut: '/login',
  },
  providers: [
    CredentialsProvider({
      name: 'Credentials',
      credentials: {
        email: { label: 'Email', type: 'email' },
        password: { label: 'Password', type: 'password' },
      },
      async authorize(credentials) {
        const { success, data } = loginSchema.safeParse(credentials);

        if (!success) throw new InvalidCredentialsError();

        const { email, password } = data;
        const user = await userService.getByEmailWithPassword(email);

        if (!user?.password) {
          throw new InvalidCredentialsError();
        }

        const isPasswordValid = await compare(password, user.password);

        if (!isPasswordValid) {
          throw new InvalidCredentialsError();
        }

        if (!user.emailVerified) throw new EmailNotVerifiedError();

        return {
          id: user.id,
          email: user.email,
          name: user.name,
          role: user.role,
        };
      },
    }),
  ],
  callbacks: {
    jwt({ token, user, trigger, session }) {
      if (user) {
        token.id = user.id;
        token.email = user.email;
        token.name = user.name;
        token.role = user.role;
      }
      if (trigger === 'update' && session) {
        token.name = session.name ?? token.name;
        token.email = session.email ?? token.email;
      }
      return token;
    },
    session({ session, token }) {
      if (session.user) {
        session.user.id = token.id;
        session.user.email = token.email ?? '';
        session.user.name = token.name ?? '';
        session.user.role = token.role;
      }
      return session;
    },
  },
});
