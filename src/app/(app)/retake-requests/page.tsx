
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

interface Request {
  id: string; // student's UID
  displayName: string;
  email: string;
  requestDate?: Timestamp;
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
      // Query without ordering first to avoid composite index requirement
      const q = query(
        collection(db, "users"),
        where("retakeRequestStatus", "==", "pending")
      );
      const querySnapshot = await getDocs(q);
      let fetchedRequests = querySnapshot.docs.map(doc => ({
        id: doc.id,
        ...doc.data()
      } as Request));

      // Sort manually in the client-side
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
          <CardDescription><Translatable>Approve or decline requests from students to retake the level test.</Translatable></CardDescription>
        </CardHeader>
        <CardContent>
          {isLoading ? (
            <Loader2 className="mx-auto h-8 w-8 animate-spin" />
          ) : (
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead><Translatable>Student Name</Translatable></TableHead>
                  <TableHead><Translatable>Email</Translatable></TableHead>
                  <TableHead><Translatable>Request Date</Translatable></TableHead>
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
                      <TableCell className="text-right space-x-2">
                        <Button
                          size="sm"
                          onClick={() => handleApprove(request.id)}
                          disabled={isProcessing === request.id}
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
                      </TableCell>
                    </TableRow>
                  ))
                ) : (
                  <TableRow>
                    <TableCell colSpan={4} className="text-center h-24">
                      <Translatable>No pending requests.</Translatable>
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
