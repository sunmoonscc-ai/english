
'use server';

/**
 * @fileOverview User management flows for admin users.
 * - resetUserPassword - Resets a user's password to their email.
 * - deleteUserInServer - Deletes a user from Firebase Auth and Firestore.
 */

import { ai } from '@/ai/genkit';
import { z } from 'zod';
import * as admin from 'firebase-admin';
import { db } from '@/lib/firebase';
import { doc, deleteDoc } from 'firebase/firestore';

// Initialize Firebase Admin SDK if not already initialized
if (!admin.apps.length) {
  admin.initializeApp({
    credential: admin.credential.applicationDefault(),
  });
}

const authAdmin = admin.auth();

// ======== Reset Password Flow ========

const ResetPasswordInputSchema = z.object({
  uid: z.string().describe('The UID of the user to update.'),
  email: z.string().email().describe('The email of the user, to be set as the new password.'),
});
export type ResetPasswordInput = z.infer<typeof ResetPasswordInputSchema>;

const ResetPasswordOutputSchema = z.object({
  success: z.boolean(),
  message: z.string().optional(),
});
export type ResetPasswordOutput = z.infer<typeof ResetPasswordOutputSchema>;

export async function resetUserPassword(input: ResetPasswordInput): Promise<ResetPasswordOutput> {
  return resetUserPasswordFlow(input);
}

const resetUserPasswordFlow = ai.defineFlow(
  {
    name: 'resetUserPasswordFlow',
    inputSchema: ResetPasswordInputSchema,
    outputSchema: ResetPasswordOutputSchema,
  },
  async ({ uid, email }) => {
    try {
      await authAdmin.updateUser(uid, {
        password: email,
      });
      return { success: true };
    } catch (error: any) {
      console.error('Error resetting user password:', error);
      return { success: false, message: error.message };
    }
  }
);


// ======== Delete User Flow ========

const DeleteUserInputSchema = z.object({
  uid: z.string().describe('The UID of the user to delete.'),
});
export type DeleteUserInput = z.infer<typeof DeleteUserInputSchema>;

const DeleteUserOutputSchema = z.object({
  success: z.boolean(),
  message: z.string().optional(),
});
export type DeleteUserOutput = z.infer<typeof DeleteUserOutputSchema>;

export async function deleteUserInServer(input: DeleteUserInput): Promise<DeleteUserOutput> {
    return deleteUserFlow(input);
}

const deleteUserFlow = ai.defineFlow(
    {
        name: 'deleteUserFlow',
        inputSchema: DeleteUserInputSchema,
        outputSchema: DeleteUserOutputSchema
    },
    async ({ uid }) => {
        try {
            // Delete from Firestore
            const userDocRef = doc(db, 'users', uid);
            await deleteDoc(userDocRef);

            // Delete from Firebase Authentication
            await authAdmin.deleteUser(uid);
            
            return { success: true };

        } catch (error: any) {
            console.error('Error deleting user:', error);
            return { success: false, message: error.message };
        }
    }
);
