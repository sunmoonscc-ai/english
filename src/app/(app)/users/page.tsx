
'use client';

import { useState, useEffect, useMemo, useCallback, Fragment } from 'react';
import { useAuth } from '@/hooks/use-auth';
import { useRouter } from 'next/navigation';
import { db } from '@/lib/firebase';
import { collection, getDocs, Timestamp, doc, updateDoc, deleteField, writeBatch, getDocs as getSubDocs, query as subQuery } from 'firebase/firestore';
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
import type { RetakeRequest } from '@/components/auth-provider';

interface AppUser {
  uid: string;
  displayName: string;
  email: string;
  job: 'student' | 'teacher';
  createdAt: Timestamp;
  retakeRequests?: {
    reading?: RetakeRequest;
    writing?: RetakeRequest;
  }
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
  const [pageLoading, setPageLoading] = useState(true);
  const { toast } = useToast();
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
    setPageLoading(true);
    fetchUsers().finally(() => setPageLoading(false));
  }, [user, loading, router, isAdmin, fetchUsers]);

  const runAction = async (actionId: string, fn: () => Promise<void>) => {
    setActionLoading(prev => ({...prev, [actionId]: true}));
    await fn();
    setActionLoading(prev => ({...prev, [actionId]: false}));
  }
  
 const handleApprove = async (studentId: string, testId: 'reading' | 'writing') => {
    await runAction(`approve-${studentId}-${testId}`, async () => {
      try {
        const studentDocRef = doc(db, "users", studentId);
        const batch = writeBatch(db);

        const updateData: any = {
          [`retakeRequests.${testId}.status`]: 'approved',
        };

        if (testId === 'reading') {
          updateData.level = deleteField();
          updateData.levelTest = deleteField();
        }
        
        batch.update(studentDocRef, updateData);

        if (testId === 'writing') {
          // Delete all documents in the writingTests subcollection
          const writingTestsCollectionRef = collection(db, `users/${studentId}/writingTests`);
          const writingTestsSnapshot = await getSubDocs(writingTestsCollectionRef);
          writingTestsSnapshot.forEach(doc => {
            batch.delete(doc.ref);
          });
        }
        
        await batch.commit();

        await fetchUsers();
        toast({ title: "Success", description: `Retake request for ${testId} test approved.` });
      } catch(error) {
        console.error("Error approving request:", error);
        toast({ variant: "destructive", title: "Error", description: "Could not approve the request." });
      }
    });
  };

  const handleDecline = async (studentId: string, testId: 'reading' | 'writing') => {
    await runAction(`decline-${studentId}-${testId}`, async () => {
      try {
        const studentDocRef = doc(db, "users", studentId);
        await updateDoc(studentDocRef, {
          [`retakeRequests.${testId}.status`]: 'declined',
        });
        await fetchUsers();
        toast({ title: "Success", description: `Retake request for ${testId} test has been declined.` });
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
      const aHasPending = Object.values(a.retakeRequests || {}).some(r => r.status === 'pending');
      const bHasPending = Object.values(b.retakeRequests || {}).some(r => r.status === 'pending');

      if (aHasPending && !bHasPending) return -1;
      if (!aHasPending && bHasPending) return 1;

      // If both have pending or neither has, sort by creation date (newest first)
      const dateA = a.createdAt?.toMillis() || 0;
      const dateB = b.createdAt?.toMillis() || 0;
      return dateB - dateA;
    });
  }, [users]);
  
  const getPendingRequests = (user: AppUser) => {
    if (!user.retakeRequests) return [];
    return Object.entries(user.retakeRequests)
      .filter(([, req]) => req.status === 'pending')
      .map(([testId, req]) => ({ testId: testId as 'reading' | 'writing', ...req }));
  };


  if (pageLoading || loading || !isAdmin) {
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
                  sortedUsers.map((u) => {
                    const pendingRequests = getPendingRequests(u);
                    return (
                        <Fragment key={u.uid}>
                            <TableRow className={cn(pendingRequests.length > 0 ? 'bg-yellow-50/50' : '', 'border-b-0')}>
                                <TableCell className="font-medium">{u.displayName}</TableCell>
                                <TableCell>{u.email}</TableCell>
                                <TableCell className="capitalize">{u.job}</TableCell>
                                <TableCell>{formatDate(u.createdAt)}</TableCell>
                            </TableRow>
                            
                            <TableRow className={cn(pendingRequests.length > 0 ? 'bg-yellow-50/50' : '', 'border-b-0')}>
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

                            {pendingRequests.map(req => (
                               <TableRow key={req.testId} className='bg-yellow-50/50'>
                                    <TableCell colSpan={4} className="py-2">
                                        <div className="flex items-center justify-end gap-2 text-sm">
                                            <div className='flex items-center gap-2 text-xs text-muted-foreground mr-auto'>
                                                <span className="font-bold capitalize">Retake Request ({req.testId}):</span>
                                                {getStatusBadge(req.status)}
                                                <span>{formatDate(req.date)}</span>
                                            </div>
                                            <Button size="sm" onClick={() => handleApprove(u.uid, req.testId)} disabled={actionLoading[`approve-${u.uid}-${req.testId}`]} className="bg-green-600 hover:bg-green-700 text-white">
                                            {actionLoading[`approve-${u.uid}-${req.testId}`] && <Loader2 className="mr-2 h-4 w-4 animate-spin"/>}
                                            Approve
                                            </Button>
                                            <Button size="sm" variant="destructive" onClick={() => handleDecline(u.uid, req.testId)} disabled={actionLoading[`decline-${u.uid}-${req.testId}`]}>
                                            {actionLoading[`decline-${u.uid}-${req.testId}`] && <Loader2 className="mr-2 h-4 w-4 animate-spin"/>}
                                            Decline
                                            </Button>
                                        </div>
                                    </TableCell>
                                </TableRow>
                            ))}
                        </Fragment>
                    )
                  })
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
              sortedUsers.map(u => {
                const pendingRequests = getPendingRequests(u);
                return (
                  <Card key={u.uid} className={cn("w-full", pendingRequests.length > 0 ? 'bg-yellow-50' : '')}>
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
                      
                      {pendingRequests.length > 0 && (
                        <div className="p-3 bg-muted/50 rounded-lg space-y-4">
                          {pendingRequests.map(req => (
                            <div key={req.testId} className="space-y-3">
                                <p className="font-semibold text-sm capitalize">Retake Request ({req.testId})</p>
                                <div className="flex justify-between items-center text-sm">
                                    <span className="text-muted-foreground">Date</span>
                                    <span className="font-medium">{formatDate(req.date)}</span>
                                </div>
                                <div className="flex justify-between items-center text-sm">
                                    <span className="text-muted-foreground">Status</span>
                                    {getStatusBadge(req.status)}
                                </div>
                                <div className="flex gap-2 pt-2">
                                      <Button size="sm" onClick={() => handleApprove(u.uid, req.testId)} disabled={actionLoading[`approve-${u.uid}-${req.testId}`]} className="w-full bg-green-600 hover:bg-green-700 text-white">
                                        {actionLoading[`approve-${u.uid}-${req.testId}`] && <Loader2 className="mr-2 h-4 w-4 animate-spin"/>}
                                        Approve
                                      </Button>
                                      <Button size="sm" variant="destructive" onClick={() => handleDecline(u.uid, req.testId)} disabled={actionLoading[`decline-${u.uid}-${req.testId}`]} className="w-full">
                                        {actionLoading[`decline-${u.uid}-${req.testId}`] && <Loader2 className="mr-2 h-4 w-4 animate-spin"/>}
                                        Decline
                                      </Button>
                                </div>
                            </div>
                          ))}
                        </div>
                      )}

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
                    </CardContent>
                  </Card>
                )
              })
            ) : (
              <p className="text-center text-muted-foreground py-10">No users found.</p>
            )}
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
