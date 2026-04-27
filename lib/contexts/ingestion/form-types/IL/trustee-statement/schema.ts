import { z } from 'zod'

const ShareCount = z.coerce.bigint()

const TaxTrack = z.enum(['102_cg', '102_ordinary', '3i'])

const GrantSchema = z.object({
	grantId: z.string(),
	grantDate: z.string(),
	instrument: z.string(),
	sharesGranted: ShareCount,
	sharesVested: ShareCount,
	taxTrack: TaxTrack,
	lockupEndDate: z.string().optional(),
})

export const TrusteeStatementSchema = z.object({
	taxYear: z.number().int(),
	trusteeName: z.string(),
	employerName: z.string(),
	grants: z.array(GrantSchema),
})

export type TrusteeStatement = z.infer<typeof TrusteeStatementSchema>
