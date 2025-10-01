
'use server';

/**
 * @fileOverview User management flows for admin users.
 * - resetUserPassword - Resets a user's password to their email.
 * - deleteUserInServer - Deletes a user from Firebase Auth and Firestore.
 */

import { ai } from '@/ai/genkit';
import { z } from 'zod';
import * as admin from 'firebase-admin';

// Helper to prevent multiple initializations
const ensureAdminInitialized = () => {
  if (!admin.apps.length) {
    // When running on App Hosting, the config is automatically provided.
    admin.initializeApp();
  }
};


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
      ensureAdminInitialized();
      const authAdmin = admin.auth();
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
            ensureAdminInitialized();
            const dbAdmin = admin.firestore();
            const authAdmin = admin.auth();
            
            // Delete from Firestore using Admin SDK
            const userDocRef = dbAdmin.collection('users').doc(uid);
            await userDocRef.delete();

            // Delete from Firebase Authentication
            await authAdmin.deleteUser(uid);
            
            return { success: true };

        } catch (error: any) {
            console.error('Error deleting user:', error);
            return { success: false, message: error.message };
        }
    }
);
