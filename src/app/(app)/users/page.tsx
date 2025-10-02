
'use client';

import { useState, useEffect, useMemo, useCallback, Fragment } from 'react';
import { useAuth } from '@/hooks/use-auth';
import { useRouter } from 'next/navigation';
import { db } from '@/lib/firebase';
import { collection, getDocs, Timestamp, doc, updateDoc, deleteField } from 'firebase/firestore';
import { Button } from '@/components/ui/button';
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from '@/components/ui/card';
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table';
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
  AlertDialogTrigger,
} from "@/components/ui/alert-dialog";
import { Loader2, Trash2, KeyRound } from 'lucide-react';
import { useToast } from '@/hooks/use-toast';
import { resetUserPassword, deleteUserInServer } from '@/ai/flows/user-management-flow';
import { Badge } from '@/components/ui/badge';
import { cn } from '@/lib/utils';
import React from 'react';
import { useLoading } from '@/contexts/loading-context';

interface AppUser {
  uid: string;
  displayName: string;
  email: string;
  job: 'student' | 'teacher';
  createdAt: Timestamp;
  retakeRequestStatus?: 'none' | 'pending' | 'approved' | 'declined';
  retakeRequestDate?: Timestamp;
}

const formatDate = (date: any) => {
  if (!date) return 'N/A';
  if (date instanceof Timestamp) {
    return date.toDate().toLocaleString();
  }
  return new Date(date).toLocaleString();
};

export default function UsersPage() {
  const { user, loading } = useAuth();
  const router = useRouter();
  const [users, setUsers] = useState<AppUser[]>([]);
  const { toast } = useToast();
  const { withLoading } = useLoading();
  const [actionLoading, setActionLoading] = useState<Record<string, boolean>>({});

  const isAdmin = useMemo(() => user?.email?.toLowerCase() === 'admin@gmail.com', [user]);

  const fetchUsers = useCallback(async () => {
    try {
      const querySnapshot = await getDocs(collection(db, 'users'));
      const fetchedUsers = querySnapshot.docs.map(
        (doc) => ({ ...doc.data(), uid: doc.id } as AppUser)
      );
      setUsers(fetchedUsers);
    } catch (error) {
      console.error('Error fetching users:', error);
      toast({
        variant: 'destructive',
        title: 'Error',
        description: 'Could not load users.',
      });
    }
  }, [toast]);

  useEffect(() => {
    if (loading) return;
    if (!isAdmin) {
      router.replace('/dashboard');
      return;
    }
    withLoading(fetchUsers);
  }, [user, loading, router, isAdmin, fetchUsers, withLoading]);

  const runAction = async (actionId: string, fn: () => Promise<void>) => {
    setActionLoading(prev => ({...prev, [actionId]: true}));
    await withLoading(fn);
    setActionLoading(prev => ({...prev, [actionId]: false}));
  }
  
  const handleApprove = async (studentId: string) => {
    await runAction(`approve-${studentId}`, async () => {
      try {
        const studentDocRef = doc(db, "users", studentId);
        await updateDoc(studentDocRef, {
          retakeRequestStatus: 'approved',
          level: deleteField(),
          levelTest: deleteField(),
        });
        await fetchUsers();
        toast({ title: "Success", description: "Retake request approved. The student can now retake the test." });
      } catch(error) {
        console.error("Error approving request:", error);
        toast({ variant: "destructive", title: "Error", description: "Could not approve the request." });
      }
    });
  };

  const handleDecline = async (studentId: string) => {
    await runAction(`decline-${studentId}`, async () => {
      try {
        const studentDocRef = doc(db, "users", studentId);
        await updateDoc(studentDocRef, {
          retakeRequestStatus: 'declined',
        });
        await fetchUsers();
        toast({ title: "Success", description: "Retake request has been declined." });
      } catch (error) {
        console.error("Error declining request:", error);
        toast({ variant: "destructive", title: "Error", description: "Could not decline the request." });
      }
    });
  };

  const handleResetPassword = async (targetUser: AppUser) => {
    await runAction(`reset-${targetUser.uid}`, async () => {
      try {
        const result = await resetUserPassword({ uid: targetUser.uid, email: targetUser.email });
        if (!result.success) {
          throw new Error(result.message);
        }
        toast({
          title: 'Password Reset',
          description: `${targetUser.displayName}'s password has been reset to their email address.`,
        });
      } catch(error) {
        console.error('Error resetting password:', error);
        toast({
            variant: 'destructive',
            title: 'Error',
            description: `Could not reset password for ${targetUser.displayName}.`,
        });
      }
    });
  };

  const handleDeleteUser = async (uid: string) => {
    await runAction(`delete-${uid}`, async () => {
      try {
          const result = await deleteUserInServer({ uid });
          if (result.success) {
              setUsers(prevUsers => prevUsers.filter(u => u.uid !== uid));
              toast({
                  title: "User Deleted",
                  description: "The user has been successfully deleted.",
              });
          } else {
              throw new Error(result.message);
          }
      } catch (error) {
          console.error("Error deleting user:", error);
          toast({ variant: "destructive", title: "Error", description: "Could not delete the user." });
      }
    });
  };
  
  const getStatusBadge = (status?: string) => {
    if (!status || status === 'none') return null;
    switch(status) {
        case 'pending':
            return <Badge variant="secondary" className="bg-yellow-100 text-yellow-800">Pending</Badge>;
        case 'approved':
            return <Badge variant="secondary" className="bg-green-100 text-green-800">Approved</Badge>;
        case 'declined':
            return <Badge variant="destructive">Declined</Badge>;
        default:
            return <Badge variant="outline">Unknown</Badge>;
    }
  }

  const sortedUsers = useMemo(() => {
    return [...users].sort((a, b) => {
      // Prioritize users with 'pending' retake requests
      const aIsPending = a.retakeRequestStatus === 'pending';
      const bIsPending = b.retakeRequestStatus === 'pending';

      if (aIsPending && !bIsPending) return -1;
      if (!aIsPending && bIsPending) return 1;

      // If both are pending, sort by request date (oldest first)
      if (aIsPending && bIsPending) {
        const dateA = a.retakeRequestDate?.toMillis() || 0;
        const dateB = b.retakeRequestDate?.toMillis() || 0;
        return dateA - dateB;
      }

      // For all other users, sort by creation date (newest first)
      const dateA = a.createdAt?.toMillis() || 0;
      const dateB = b.createdAt?.toMillis() || 0;
      return dateB - dateA;
    });
  }, [users]);

  if (loading || !isAdmin) {
    return null;
  }

  return (
    <div className="container mx-auto p-4 md:p-8">
      <Card>
        <CardHeader>
          <CardTitle>
            User Management
          </CardTitle>
          <CardDescription>
            View, manage, and take actions on user accounts. Retake requests are prioritized at the top.
          </CardDescription>
        </CardHeader>
        <CardContent>
          {/* Desktop Table View */}
          <div className="hidden md:block">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Name</TableHead>
                  <TableHead>Email</TableHead>
                  <TableHead>Role</TableHead>
                  <TableHead>Joined Date</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {sortedUsers.length > 0 ? (
                  sortedUsers.map((u) => (
                    <Fragment key={u.uid}>
                        <TableRow className={cn(u.retakeRequestStatus === 'pending' ? 'bg-yellow-50/50' : '', 'border-b-0')}>
                            <TableCell className="font-medium">{u.displayName}</TableCell>
                            <TableCell>{u.email}</TableCell>
                            <TableCell className="capitalize">{u.job}</TableCell>
                            <TableCell>{formatDate(u.createdAt)}</TableCell>
                        </TableRow>
                        
                        <TableRow className={cn(u.retakeRequestStatus === 'pending' ? 'bg-yellow-50/50' : '', 'border-b-0')}>
                            <TableCell colSpan={4} className="py-2">
                                <div className="flex items-center justify-end gap-2 text-sm">
                                    <Button size="sm" variant="outline" onClick={() => handleResetPassword(u)} disabled={actionLoading[`reset-${u.uid}`]}>
                                        {actionLoading[`reset-${u.uid}`] ? <Loader2 className="mr-2 h-4 w-4 animate-spin"/> : <KeyRound className="mr-2 h-4 w-4" />} 
                                        Reset Password
                                    </Button>
                                    <AlertDialog>
                                        <AlertDialogTrigger asChild>
                                            <Button size="sm" variant="destructive" disabled={u.uid === user.uid || actionLoading[`delete-${u.uid}`]}>
                                                {actionLoading[`delete-${u.uid}`] ? <Loader2 className="mr-2 h-4 w-4 animate-spin"/> : <Trash2 className="mr-2 h-4 w-4" />}
                                                Delete User
                                            </Button>
                                        </AlertDialogTrigger>
                                        <AlertDialogContent>
                                            <AlertDialogHeader>
                                                <AlertDialogTitle>Are you sure?</AlertDialogTitle>
                                                <AlertDialogDescription>This action cannot be undone. This will permanently delete the user account and all associated data.</AlertDialogDescription>
                                            </AlertDialogHeader>
                                            <AlertDialogFooter>
                                                <AlertDialogCancel>Cancel</AlertDialogCancel>
                                                <AlertDialogAction onClick={() => handleDeleteUser(u.uid)} className="bg-destructive hover:bg-destructive/90">Delete</AlertDialogAction>
                                            </AlertDialogFooter>
                                        </AlertDialogContent>
                                    </AlertDialog>
                                </div>
                            </TableCell>
                        </TableRow>

                        {u.retakeRequestStatus === 'pending' && (
                           <TableRow className='bg-yellow-50/50'>
                                <TableCell colSpan={4} className="py-2">
                                    <div className="flex items-center justify-end gap-2 text-sm">
                                        <div className='flex items-center gap-2 text-xs text-muted-foreground mr-auto'>
                                            <span className="font-bold">Retake Request:</span>
                                            {getStatusBadge(u.retakeRequestStatus)}
                                            <span>{formatDate(u.retakeRequestDate)}</span>
                                        </div>
                                        <Button size="sm" onClick={() => handleApprove(u.uid)} disabled={actionLoading[`approve-${u.uid}`]} className="bg-green-600 hover:bg-green-700 text-white">
                                        {actionLoading[`approve-${u.uid}`] && <Loader2 className="mr-2 h-4 w-4 animate-spin"/>}
                                        Approve
                                        </Button>
                                        <Button size="sm" variant="destructive" onClick={() => handleDecline(u.uid)} disabled={actionLoading[`decline-${u.uid}`]}>
                                        {actionLoading[`decline-${u.uid}`] && <Loader2 className="mr-2 h-4 w-4 animate-spin"/>}
                                        Decline
                                        </Button>
                                    </div>
                                </TableCell>
                            </TableRow>
                        )}
                    </Fragment>
                  ))
                ) : (
                  <TableRow>
                    <TableCell colSpan={4} className="text-center h-24">
                      No users found.
                    </TableCell>
                  </TableRow>
                )}
              </TableBody>
            </Table>
          </div>
          
          {/* Mobile Card View */}
          <div className="grid grid-cols-1 gap-4 md:hidden">
            {sortedUsers.length > 0 ? (
              sortedUsers.map(u => (
                <Card key={u.uid} className={cn("w-full", u.retakeRequestStatus === 'pending' ? 'bg-yellow-50' : '')}>
                  <CardHeader>
                    <div className="flex justify-between items-start">
                      <div>
                        <CardTitle>{u.displayName}</CardTitle>
                        <CardDescription>{u.email}</CardDescription>
                      </div>
                        <Badge variant={u.job === 'teacher' ? 'destructive' : 'secondary'} className="capitalize">{u.job}</Badge>
                    </div>
                  </CardHeader>
                  <CardContent className="space-y-4">
                    <div className="text-sm text-muted-foreground">
                      Joined on {formatDate(u.createdAt)}
                    </div>
                    
                    {u.retakeRequestStatus === 'pending' ? (
                      <div className="p-3 bg-muted/50 rounded-lg space-y-3">
                          <p className="font-semibold text-sm">Retake Request</p>
                          <div className="flex justify-between items-center text-sm">
                            <span className="text-muted-foreground">Date</span>
                            <span className="font-medium">{formatDate(u.retakeRequestDate)}</span>
                          </div>
                          <div className="flex justify-between items-center text-sm">
                              <span className="text-muted-foreground">Status</span>
                              {getStatusBadge(u.retakeRequestStatus) || <span className="font-medium">N/A</span>}
                          </div>
                          <div className="flex gap-2 pt-2">
                                <Button size="sm" onClick={() => handleApprove(u.uid)} disabled={actionLoading[`approve-${u.uid}`]} className="w-full bg-green-600 hover:bg-green-700 text-white">
                                  {actionLoading[`approve-${u.uid}`] && <Loader2 className="mr-2 h-4 w-4 animate-spin"/>}
                                  Approve
                                </Button>
                                <Button size="sm" variant="destructive" onClick={() => handleDecline(u.uid)} disabled={actionLoading[`decline-${u.uid}`]} className="w-full">
                                  {actionLoading[`decline-${u.uid}`] && <Loader2 className="mr-2 h-4 w-4 animate-spin"/>}
                                  Decline
                                </Button>
                          </div>
                      </div>
                    ) : (
                      <div className="flex gap-2 pt-2">
                        <Button size="sm" variant="outline" className="w-full" onClick={() => handleResetPassword(u)} disabled={actionLoading[`reset-${u.uid}`]}>
                            {actionLoading[`reset-${u.uid}`] ? <Loader2 className="mr-2 h-4 w-4 animate-spin"/> : <KeyRound className="mr-2 h-4 w-4" />} 
                            Reset Password
                        </Button>
                        <AlertDialog>
                            <AlertDialogTrigger asChild>
                                <Button size="sm" variant="destructive" className="w-full" disabled={u.uid === user.uid || actionLoading[`delete-${u.uid}`]}>
                                    {actionLoading[`delete-${u.uid}`] ? <Loader2 className="mr-2 h-4 w-4 animate-spin"/> : <Trash2 className="mr-2 h-4 w-4" />}
                                    Delete
                                </Button>
                            </AlertDialogTrigger>
                              <AlertDialogContent>
                                <AlertDialogHeader>
                                    <AlertDialogTitle>Are you sure?</AlertDialogTitle>
                                    <AlertDialogDescription>This action cannot be undone. This will permanently delete the user account and all associated data.</AlertDialogDescription>
                                </AlertDialogHeader>
                                <AlertDialogFooter>
                                    <AlertDialogCancel>Cancel</AlertDialogCancel>
                                    <AlertDialogAction onClick={() => handleDeleteUser(u.uid)} className="bg-destructive hover:bg-destructive/90">Delete</AlertDialogAction>
                                </AlertDialogFooter>
                            </AlertDialogContent>
                        </AlertDialog>
                      </div>
                    )}
                  </CardContent>
                </Card>
              ))
            ) : (
              <p className="text-center text-muted-foreground py-10">No users found.</p>
            )}
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
