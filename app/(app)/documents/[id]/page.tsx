export default async function DocumentDetailPage({ params }: { params: Promise<{ id: string }> }) {
	const { id } = await params

	return (
		<div className="space-y-4">
			<h2 className="text-2xl font-bold">Document {id}</h2>
			<div className="rounded-xl border bg-card p-6 text-card-foreground shadow-sm">
				<p className="text-muted-foreground">
					PDF preview and document details will be implemented in a future phase.
				</p>
			</div>
		</div>
	)
}
