
"use client";

import { useState, useEffect, useCallback } from 'react';
import { useAuth } from '@/hooks/use-auth';
import { useRouter } from 'next/navigation';
import { db } from '@/lib/firebase';
import { collection, getDocs, doc, updateDoc, query, where, orderBy, deleteField, Timestamp } from 'firebase/firestore';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { Loader2 } from 'lucide-react';
import { useToast } from '@/hooks/use-toast';
import { Translatable } from '@/components/translatable';
import { Badge } from '@/components/ui/badge';

interface Request {
  id: string; // student's UID
  displayName: string;
  email: string;
  requestDate?: Timestamp;
  retakeRequestStatus?: 'pending' | 'approved' | 'declined';
}

export default function RetakeRequestsPage() {
  const { user, loading } = useAuth();
  const router = useRouter();
  const [requests, setRequests] = useState<Request[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [isProcessing, setIsProcessing] = useState<string | null>(null); // Store the ID of the request being processed
  const { toast } = useToast();

  const isAdmin = user?.email?.toLowerCase() === 'admin@gmail.com';

  const fetchRequests = useCallback(async () => {
    if (!isAdmin) return;
    setIsLoading(true);
    try {
      // Query for users who have made a request. The 'in' operator can handle up to 10 items.
      const q = query(
        collection(db, "users"),
        where("retakeRequestStatus", "in", ["pending", "approved", "declined"])
      );
      const querySnapshot = await getDocs(q);
      let fetchedRequests = querySnapshot.docs.map(doc => ({
        id: doc.id,
        ...doc.data()
      } as Request));

      // Sort manually in the client-side by date
      fetchedRequests.sort((a, b) => {
        const dateA = a.requestDate ? a.requestDate.toMillis() : 0;
        const dateB = b.requestDate ? b.requestDate.toMillis() : 0;
        return dateB - dateA;
      });

      setRequests(fetchedRequests);
    } catch (error) {
      console.error("Error fetching retake requests:", error);
      toast({ variant: "destructive", title: "Error", description: "Could not load requests." });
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
    fetchRequests();
  }, [user, loading, router, isAdmin, fetchRequests]);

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
      fetchRequests(); // Refresh the list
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
      fetchRequests(); // Refresh the list
    } catch (error) {
      console.error("Error declining request:", error);
      toast({ variant: "destructive", title: "Error", description: "Could not decline the request." });
    } finally {
      setIsProcessing(null);
    }
  };
  
  const getStatusBadge = (status?: string) => {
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

  if (loading || (!isAdmin && !loading)) {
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
          <CardTitle><Translatable>Level Test Retake Requests</Translatable></CardTitle>
          <CardDescription><Translatable>Review and manage all student requests to retake the level test.</Translatable></CardDescription>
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
                  <TableHead><Translatable>Student Name</Translatable></TableHead>
                  <TableHead><Translatable>Email</Translatable></TableHead>
                  <TableHead><Translatable>Request Date</Translatable></TableHead>
                  <TableHead><Translatable>Status</Translatable></TableHead>
                  <TableHead className="text-right"><Translatable>Actions</Translatable></TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {requests.length > 0 ? (
                  requests.map((request) => (
                    <TableRow key={request.id}>
                      <TableCell className="font-medium">{request.displayName}</TableCell>
                      <TableCell>{request.email}</TableCell>
                      <TableCell>{request.requestDate ? request.requestDate.toDate().toLocaleString() : 'N/A'}</TableCell>
                      <TableCell>{getStatusBadge(request.retakeRequestStatus)}</TableCell>
                      <TableCell className="text-right space-x-2">
                        {request.retakeRequestStatus === 'pending' ? (
                          <>
                            <Button
                              size="sm"
                              onClick={() => handleApprove(request.id)}
                              disabled={isProcessing === request.id}
                              className="bg-green-600 hover:bg-green-700 text-white"
                            >
                              {isProcessing === request.id ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : null}
                              <Translatable>Approve</Translatable>
                            </Button>
                            <Button
                              size="sm"
                              variant="destructive"
                              onClick={() => handleDecline(request.id)}
                              disabled={isProcessing === request.id}
                            >
                              {isProcessing === request.id ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : null}
                              <Translatable>Decline</Translatable>
                            </Button>
                          </>
                        ) : (
                            <span className="text-sm text-muted-foreground italic"><Translatable>Processed</Translatable></span>
                        )}
                      </TableCell>
                    </TableRow>
                  ))
                ) : (
                  <TableRow>
                    <TableCell colSpan={5} className="text-center h-24">
                      <Translatable>No retake requests found.</Translatable>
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
