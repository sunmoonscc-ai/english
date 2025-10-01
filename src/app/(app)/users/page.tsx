
'use client';

import { useState, useEffect, useCallback, useMemo } from 'react';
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
import { Loader2, Trash2, KeyRound, ArrowUpDown } from 'lucide-react';
import { useToast } from '@/hooks/use-toast';
import { Translatable } from '@/components/translatable';
import { resetUserPassword, deleteUserInServer } from '@/ai/flows/user-management-flow';
import { Badge } from '@/components/ui/badge';

interface AppUser {
  uid: string;
  displayName: string;
  email: string;
  job: 'student' | 'teacher';
  createdAt: Timestamp;
  retakeRequestStatus?: 'pending' | 'approved' | 'declined';
  retakeRequestDate?: Timestamp;
}

type SortKey = 'displayName' | 'createdAt';
type SortDirection = 'asc' | 'desc';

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
  const [isLoading, setIsLoading] = useState(true);
  const [isProcessing, setIsProcessing] = useState<string | null>(null);
  const { toast } = useToast();
  const [sortKey, setSortKey] = useState<SortKey>('createdAt');
  const [sortDirection, setSortDirection] = useState<SortDirection>('desc');

  const isAdmin = useMemo(() => user?.email?.toLowerCase() === 'admin@gmail.com', [user]);

  const fetchUsers = useCallback(async () => {
    if (!isAdmin) return;
    setIsLoading(true);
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
    } finally {
      setIsLoading(false);
    }
  }, [isAdmin, toast]);

  useEffect(() => {
    if (loading) return;
    if (!isAdmin) {
      router.replace('/dashboard');
      return;
    }
    fetchUsers();
  }, [user, loading, router, isAdmin, fetchUsers]);
  
  const handleApprove = async (studentId: string) => {
    setIsProcessing(studentId);
    try {
      const studentDocRef = doc(db, "users", studentId);
      await updateDoc(studentDocRef, {
        retakeRequestStatus: 'approved',
        level: deleteField(),
        levelTest: deleteField(),
      });
      toast({ title: "Success", description: "Retake request approved. The student can now retake the test." });
      fetchUsers(); // Refresh the list
    } catch (error) {
      console.error("Error approving request:", error);
      toast({ variant: "destructive", title: "Error", description: "Could not approve the request." });
    } finally {
      setIsProcessing(null);
    }
  };

  const handleDecline = async (studentId: string) => {
    setIsProcessing(studentId);
    try {
      const studentDocRef = doc(db, "users", studentId);
      await updateDoc(studentDocRef, {
        retakeRequestStatus: 'declined',
      });
      toast({ title: "Success", description: "Retake request has been declined." });
      fetchUsers(); // Refresh the list
    } catch (error) {
      console.error("Error declining request:", error);
      toast({ variant: "destructive", title: "Error", description: "Could not decline the request." });
    } finally {
      setIsProcessing(null);
    }
  };

  const handleResetPassword = async (targetUser: AppUser) => {
    setIsProcessing(targetUser.uid);
    try {
      const result = await resetUserPassword({ uid: targetUser.uid, email: targetUser.email });
      if (result.success) {
        toast({
          title: 'Password Reset',
          description: `${targetUser.displayName}'s password has been reset to their email address.`,
        });
      } else {
        throw new Error(result.message);
      }
    } catch (error) {
      console.error('Error resetting password:', error);
      toast({
        variant: 'destructive',
        title: 'Error',
        description: `Could not reset password for ${targetUser.displayName}.`,
      });
    } finally {
      setIsProcessing(null);
    }
  };

  const handleDeleteUser = async (uid: string) => {
    setIsProcessing(uid);
    try {
        const result = await deleteUserInServer({ uid });
        if (result.success) {
            toast({
                title: "User Deleted",
                description: "The user has been successfully deleted.",
            });
            fetchUsers();
        } else {
            throw new Error(result.message);
        }
    } catch (error) {
      console.error("Error deleting user:", error);
      toast({ variant: "destructive", title: "Error", description: "Could not delete the user." });
    } finally {
        setIsProcessing(null);
    }
  };

  const handleSort = (key: SortKey) => {
    if (sortKey === key) {
      setSortDirection(sortDirection === 'asc' ? 'desc' : 'asc');
    } else {
      setSortKey(key);
      setSortDirection('asc');
    }
  };
  
  const getStatusBadge = (status?: string) => {
    if (!status || status === 'none' || status === 'approved') return null;
    switch(status) {
        case 'pending':
            return <Badge variant="secondary" className="bg-yellow-100 text-yellow-800">Pending</Badge>;
        case 'declined':
            return <Badge variant="destructive">Declined</Badge>;
        default:
            return <Badge variant="outline">Unknown</Badge>;
    }
  }

  const sortedUsers = useMemo(() => {
    return [...users].sort((a, b) => {
      let compareA = a[sortKey];
      let compareB = b[sortKey];
      
      if (sortKey === 'createdAt') {
        compareA = a.createdAt?.toMillis() || 0;
        compareB = b.createdAt?.toMillis() || 0;
      }
      
      if (compareA < compareB) {
        return sortDirection === 'asc' ? -1 : 1;
      }
      if (compareA > compareB) {
        return sortDirection === 'asc' ? 1 : -1;
      }
      return 0;
    });
  }, [users, sortKey, sortDirection]);

  if (loading || !isAdmin) {
    return (
      <div className="flex h-full w-full items-center justify-center">
        <Loader2 className="h-8 w-8 animate-spin" />
      </div>
    );
  }

  return (
    <div className="container mx-auto p-4 md:p-8">
      <Card>
        <CardHeader>
          <CardTitle>
            <Translatable>User Management</Translatable>
          </CardTitle>
          <CardDescription>
            <Translatable>View, manage, and take actions on user accounts.</Translatable>
          </CardDescription>
        </CardHeader>
        <CardContent>
          {isLoading ? (
            <div className="flex justify-center p-8">
              <Loader2 className="mx-auto h-8 w-8 animate-spin" />
            </div>
          ) : (
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>
                    <Button variant="ghost" onClick={() => handleSort('displayName')}>
                      <Translatable>Name</Translatable>
                      <ArrowUpDown className="ml-2 h-4 w-4" />
                    </Button>
                  </TableHead>
                  <TableHead>
                    <Translatable>Email</Translatable>
                  </TableHead>
                  <TableHead>
                    <Translatable>Role</Translatable>
                  </TableHead>
                  <TableHead>
                    <Button variant="ghost" onClick={() => handleSort('createdAt')}>
                      <Translatable>Joined Date</Translatable>
                       <ArrowUpDown className="ml-2 h-4 w-4" />
                    </Button>
                  </TableHead>
                  <TableHead><Translatable>Retake Request</Translatable></TableHead>
                  <TableHead><Translatable>Status</Translatable></TableHead>
                  <TableHead className="text-right">
                    <Translatable>Actions</Translatable>
                  </TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {sortedUsers.length > 0 ? (
                  sortedUsers.map((u) => (
                    <TableRow key={u.uid} className={u.retakeRequestStatus === 'pending' ? 'bg-yellow-50' : ''}>
                      <TableCell className="font-medium">{u.displayName}</TableCell>
                      <TableCell>{u.email}</TableCell>
                      <TableCell className="capitalize">{u.job}</TableCell>
                      <TableCell>{formatDate(u.createdAt)}</TableCell>
                      <TableCell>{formatDate(u.retakeRequestDate)}</TableCell>
                      <TableCell>{getStatusBadge(u.retakeRequestStatus)}</TableCell>
                      <TableCell className="text-right space-x-2">
                        {u.retakeRequestStatus === 'pending' ? (
                          <>
                            <Button
                              size="sm"
                              onClick={() => handleApprove(u.uid)}
                              disabled={isProcessing === u.uid}
                              className="bg-green-600 hover:bg-green-700 text-white"
                            >
                              {isProcessing === u.uid && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
                              <Translatable>Approve</Translatable>
                            </Button>
                            <Button
                              size="sm"
                              variant="destructive"
                              onClick={() => handleDecline(u.uid)}
                              disabled={isProcessing === u.uid}
                            >
                              {isProcessing === u.uid && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
                              <Translatable>Decline</Translatable>
                            </Button>
                          </>
                        ) : (
                          <>
                            <Button
                              size="sm"
                              variant="outline"
                              onClick={() => handleResetPassword(u)}
                              disabled={isProcessing === u.uid}
                            >
                              {isProcessing === u.uid && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
                              <KeyRound className="mr-2 h-4 w-4" />
                              <Translatable>Reset Password</Translatable>
                            </Button>
                            <AlertDialog>
                                <AlertDialogTrigger asChild>
                                    <Button
                                        size="sm"
                                        variant="destructive"
                                        disabled={isProcessing === u.uid || u.uid === user.uid}
                                    >
                                        {isProcessing === u.uid && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
                                        <Trash2 className="mr-2 h-4 w-4" />
                                        <Translatable>Delete</Translatable>
                                    </Button>
                                </AlertDialogTrigger>
                                <AlertDialogContent>
                                    <AlertDialogHeader>
                                        <AlertDialogTitle>Are you sure?</AlertDialogTitle>
                                        <AlertDialogDescription>
                                            This action cannot be undone. This will permanently delete the user account and all associated data.
                                        </AlertDialogDescription>
                                    </AlertDialogHeader>
                                    <AlertDialogFooter>
                                        <AlertDialogCancel>Cancel</AlertDialogCancel>
                                        <AlertDialogAction onClick={() => handleDeleteUser(u.uid)} className="bg-destructive hover:bg-destructive/90">
                                        Delete
                                        </AlertDialogAction>
                                    </AlertDialogFooter>
                                </AlertDialogContent>
                            </AlertDialog>
                          </>
                        )}
                      </TableCell>
                    </TableRow>
                  ))
                ) : (
                  <TableRow>
                    <TableCell colSpan={7} className="text-center h-24">
                      No users found.
                    </TableCell>
                  </TableRow>
                )}
              </TableBody>
            </Table>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
