'use client';

import { Pencil, Trash2, UserCheck, UserX } from 'lucide-react';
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
import { useDialogItem } from '@/components/use-dialog-item';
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
  const editing = useDialogItem<UserSummary>();
  const deleting = useDialogItem<UserSummary>();
  const suspending = useDialogItem<UserSummary>();
  const reactivating = useDialogItem<UserSummary>();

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
                <div className="flex items-center justify-end gap-1">
                  <Tooltip>
                    <TooltipTrigger
                      render={
                        <Button
                          variant="ghost"
                          size="icon-sm"
                          aria-label={t('editTooltip')}
                          onClick={() => editing.show(user)}
                        />
                      }
                    >
                      <Pencil />
                    </TooltipTrigger>
                    <TooltipContent>
                      <p>{t('editTooltip')}</p>
                    </TooltipContent>
                  </Tooltip>
                  <Tooltip>
                    <TooltipTrigger
                      render={
                        <Button
                          variant="ghost"
                          size="icon-sm"
                          aria-label={
                            user.banned
                              ? t('reactivateTooltip')
                              : t('suspendTooltip')
                          }
                          onClick={() =>
                            user.banned
                              ? reactivating.show(user)
                              : suspending.show(user)
                          }
                        />
                      }
                    >
                      {user.banned ? <UserCheck /> : <UserX />}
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
                          variant="ghost"
                          size="icon-sm"
                          className="text-destructive"
                          aria-label={t('deleteTooltip')}
                          onClick={() => deleting.show(user)}
                        />
                      }
                    >
                      <Trash2 />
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

      {editing.item && (
        <EditUserDialog
          key={editing.item.id}
          user={editing.item}
          {...editing.dialogProps}
        />
      )}

      {suspending.item && (
        <SuspendUserDialog
          key={suspending.item.id}
          user={suspending.item}
          {...suspending.dialogProps}
        />
      )}

      {reactivating.item && (
        <ReactivateUserDialog
          key={reactivating.item.id}
          user={reactivating.item}
          {...reactivating.dialogProps}
        />
      )}

      {deleting.item && (
        <DeleteUserDialog
          key={deleting.item.id}
          user={deleting.item}
          {...deleting.dialogProps}
        />
      )}
    </>
  );
}
