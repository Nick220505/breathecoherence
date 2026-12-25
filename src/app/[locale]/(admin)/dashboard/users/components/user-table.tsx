'use client';

import { useState } from 'react';
import { Edit, Trash2, UserCheck, UserX } from 'lucide-react';
import { useLocale, useTranslations } from 'next-intl';

import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table';
import {
  Tooltip,
  TooltipContent,
  TooltipTrigger,
} from '@/components/ui/tooltip';
import type { UserSummary } from '@/features/users/types';
import { formatDate } from '@/lib/format-date';

import { DeleteUserDialog } from './delete-user-dialog';
import { EditUserDialog } from './edit-user-dialog';
import { ReactivateUserDialog } from './reactivate-user-dialog';
import { SuspendUserDialog } from './suspend-user-dialog';

interface UserTableProps {
  users: UserSummary[];
}

export function UserTable({ users }: Readonly<UserTableProps>) {
  const t = useTranslations('UserTable');
  const locale = useLocale();
  const [editingUser, setEditingUser] = useState<UserSummary | null>(null);
  const [deletingUser, setDeletingUser] = useState<UserSummary | null>(null);
  const [suspendingUser, setSuspendingUser] = useState<UserSummary | null>(
    null,
  );
  const [reactivatingUser, setReactivatingUser] = useState<UserSummary | null>(
    null,
  );

  return (
    <>
      <Table>
        <TableHeader>
          <TableRow>
            <TableHead>{t('name')}</TableHead>
            <TableHead>{t('email')}</TableHead>
            <TableHead>{t('role')}</TableHead>
            <TableHead>{t('createdAt')}</TableHead>
            <TableHead>{t('updatedAt')}</TableHead>
            <TableHead className="text-right">{t('actions')}</TableHead>
          </TableRow>
        </TableHeader>
        <TableBody>
          {users.map((user) => (
            <TableRow key={user.id}>
              <TableCell className="font-medium">{user.name}</TableCell>
              <TableCell>{user.email}</TableCell>
              <TableCell>
                <div className="flex flex-wrap gap-2">
                  <Badge
                    variant={user.role === 'ADMIN' ? 'default' : 'secondary'}
                  >
                    {t(`roles.${user.role.toLowerCase()}`)}
                  </Badge>
                  {user.banned && (
                    <Badge variant="destructive">{t('suspended')}</Badge>
                  )}
                </div>
                {user.banned && user.banReason && (
                  <p className="text-muted-foreground mt-1 max-w-60 text-xs wrap-break-word whitespace-normal">
                    {user.banReason}
                  </p>
                )}
              </TableCell>
              <TableCell>{formatDate(user.createdAt, locale)}</TableCell>
              <TableCell>{formatDate(user.updatedAt, locale)}</TableCell>
              <TableCell className="text-right">
                <div className="flex items-center justify-end gap-2">
                  <Tooltip>
                    <TooltipTrigger
                      render={
                        <Button
                          size="icon"
                          aria-label={t('editTooltip')}
                          onClick={() => setEditingUser(user)}
                        />
                      }
                    >
                      <Edit className="h-4 w-4" />
                    </TooltipTrigger>
                    <TooltipContent>
                      <p>{t('editTooltip')}</p>
                    </TooltipContent>
                  </Tooltip>
                  <Tooltip>
                    <TooltipTrigger
                      render={
                        <Button
                          variant="outline"
                          size="icon"
                          aria-label={
                            user.banned
                              ? t('reactivateTooltip')
                              : t('suspendTooltip')
                          }
                          onClick={() =>
                            user.banned
                              ? setReactivatingUser(user)
                              : setSuspendingUser(user)
                          }
                        />
                      }
                    >
                      {user.banned ? (
                        <UserCheck className="h-4 w-4" />
                      ) : (
                        <UserX className="h-4 w-4" />
                      )}
                    </TooltipTrigger>
                    <TooltipContent>
                      <p>
                        {user.banned
                          ? t('reactivateTooltip')
                          : t('suspendTooltip')}
                      </p>
                    </TooltipContent>
                  </Tooltip>
                  <Tooltip>
                    <TooltipTrigger
                      render={
                        <Button
                          variant="destructive"
                          size="icon"
                          aria-label={t('deleteTooltip')}
                          onClick={() => setDeletingUser(user)}
                        />
                      }
                    >
                      <Trash2 className="h-4 w-4" />
                    </TooltipTrigger>
                    <TooltipContent>
                      <p>{t('deleteTooltip')}</p>
                    </TooltipContent>
                  </Tooltip>
                </div>
              </TableCell>
            </TableRow>
          ))}
        </TableBody>
      </Table>

      {editingUser && (
        <EditUserDialog
          user={editingUser}
          open={!!editingUser}
          onOpenChange={(open) => !open && setEditingUser(null)}
        />
      )}

      {suspendingUser && (
        <SuspendUserDialog
          user={suspendingUser}
          open={!!suspendingUser}
          onOpenChange={(open) => !open && setSuspendingUser(null)}
        />
      )}

      {reactivatingUser && (
        <ReactivateUserDialog
          user={reactivatingUser}
          open={!!reactivatingUser}
          onOpenChange={(open) => !open && setReactivatingUser(null)}
        />
      )}

      {deletingUser && (
        <DeleteUserDialog
          user={deletingUser}
          open={!!deletingUser}
          onOpenChange={(open) => !open && setDeletingUser(null)}
        />
      )}
    </>
  );
}
