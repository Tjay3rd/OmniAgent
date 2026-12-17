"use client";

import { useState } from "react";
import { Controller, useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { CheckCircle2, Loader2 } from "lucide-react";
import axios from "axios";
import { agentConfigSchema } from "omni-shared";
import { cn } from "@/lib/utils";
import { api } from "@/lib/api";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Switch } from "@/components/ui/switch";
import {
	Select,
	SelectContent,
	SelectItem,
	SelectTrigger,
	SelectValue,
} from "@/components/ui/select";
import {
	Field,
	FieldContent,
	FieldDescription,
	FieldError,
	FieldGroup,
	FieldLabel,
} from "@/components/ui/field";
import {
	errorBox,
	fieldLabel,
	hint,
	inputBase,
	primaryButton,
	secondaryButton,
} from "@/lib/settings-ui";

// z.infer builds the TS type straight from the schema, so the form's types and
// the validation rules can never drift apart.
export type AgentConfigFormValues = z.infer<typeof agentConfigSchema>;

interface AgentConfigFormProps {
	tenantId: string;
	defaultValues: AgentConfigFormValues;
	onSaved?: (values: AgentConfigFormValues) => void;
}

const MODELS = [
	{ value: "gemini-2.5-flash", label: "Gemini 2.5 Flash (fastest, cheapest)" },
	{ value: "gemini-2.5-flash-lite", label: "Gemini 2.5 Flash lite (fast and efficient)" },
	{ value: "gemini-3.1-flash-lite", label: "Gemini 3.1 Flash Lite (fastest, cheapest)" },
	{ value: "gemini-3.5-flash", label: "Gemini 3.5 Flash (balanced)" },
	{ value: "gemini-3.5-flash-lite", label: "Gemini 3.5 Flash lite (balanced)" },
	{ value: "gemini-3.6-flash", label: "Gemini 3.6 Flash (higher quality)" },
	{ value: "gemini-3.7-flash", label: "Gemini 3.7 Flash (highest quality)" },
	{ value: "gemini-3.8-flash", label: "Gemini 3.8 Flash (highest quality)" },
] as const;

// Neutral until touched, then red (invalid) or emerald (valid).
function fieldStateClasses(opts: { isTouched: boolean; isDirty: boolean; hasError: boolean }) {
	const { isTouched, isDirty, hasError } = opts;
	if (!isTouched && !isDirty) return inputBase;
	if (hasError) return cn(inputBase, "border-red-500/60 focus-visible:ring-red-500/30");
	return cn(inputBase, "border-emerald-500/40 focus-visible:ring-emerald-500/30");
}

function ValidTick({ show }: { show: boolean }) {
	if (!show) return null;
	return <CheckCircle2 className="h-3.5 w-3.5 text-emerald-400" />;
}

export function AgentConfigForm({ tenantId, defaultValues, onSaved }: AgentConfigFormProps) {
	const [submitError, setSubmitError] = useState<string | null>(null);
	const [pending, setPending] = useState(false);

	const form = useForm<AgentConfigFormValues>({
		resolver: zodResolver(agentConfigSchema),
		defaultValues,
		mode: "onChange",
	});
	const { dirtyFields, isValid } = form.formState;
	const hasDirty = Object.keys(dirtyFields).length > 0;

	async function send(method: "POST" | "PATCH", body: Partial<AgentConfigFormValues>) {
		setSubmitError(null);
		setPending(true);

		const fullBody = { ...body, tenantId };
		const url = "/api/dashboard/settings/agent_config";

		try {
			const response =
				method === "POST" ? await api.post(url, fullBody) : await api.patch(url, fullBody);
			form.reset(response?.data);
			onSaved?.(response?.data);
		} catch (error) {
			const message = axios.isAxiosError(error) ? error.response?.data?.message : undefined;
			setSubmitError(message || "Something went wrong saving your AI settings.");
		} finally {
			setPending(false);
		}
	}

	// Full setup: handleSubmit validates every field.
	const onFullSetupSubmit = form.handleSubmit((values) => send("POST", values));

	// Tweak: validate only the fields the user actually changed.
	async function onTweak() {
		const keys = Object.keys(dirtyFields) as (keyof AgentConfigFormValues)[];
		if (!hasDirty) return;

		const ok = await form.trigger(keys);
		if (!ok) return;

		const values = form.getValues();
		const patch = Object.fromEntries(keys.map((k) => [k, values[k]])) as Partial<AgentConfigFormValues>;

		await send("PATCH", patch);
	}

	return (
		<form onSubmit={onFullSetupSubmit} className="space-y-5">
			<FieldGroup>
				<div className="grid gap-5 sm:grid-cols-2">
					<Controller
						control={form.control}
						name="modelName"
						render={({ field, fieldState }) => (
							<Field data-invalid={fieldState.invalid || undefined}>
								<FieldLabel htmlFor="modelName" className={fieldLabel}>
									Model
								</FieldLabel>
								<Select onValueChange={field.onChange} value={field.value}>
									<SelectTrigger
										id="modelName"
										aria-invalid={fieldState.invalid}
										className={cn(
											"w-full text-sm",
											fieldStateClasses({
												isTouched: fieldState.isTouched,
												isDirty: fieldState.isDirty,
												hasError: fieldState.invalid,
											}),
										)}
									>
										<SelectValue placeholder="Select a model" />
									</SelectTrigger>
									<SelectContent className="border-zinc-800 bg-zinc-900 text-zinc-200">
										{MODELS.map((m) => (
											<SelectItem
												key={m.value}
												value={m.value}
												className="focus:bg-zinc-800 focus:text-zinc-100"
											>
												{m.label}
											</SelectItem>
										))}
									</SelectContent>
								</Select>
								<FieldError errors={fieldState.error ? [fieldState.error] : undefined} />
							</Field>
						)}
					/>

					<Controller
						control={form.control}
						name="temperature"
						render={({ field, fieldState }) => (
							<Field data-invalid={fieldState.invalid || undefined}>
								<FieldLabel htmlFor="temperature" className={cn(fieldLabel, "flex items-center gap-1.5")}>
									Temperature
									<ValidTick show={!fieldState.invalid && (fieldState.isTouched || fieldState.isDirty)} />
								</FieldLabel>
								<Input
									id="temperature"
									type="number"
									step="0.1"
									min={0}
									max={2}
									aria-invalid={fieldState.invalid}
									className={fieldStateClasses({
										isTouched: fieldState.isTouched,
										isDirty: fieldState.isDirty,
										hasError: fieldState.invalid,
									})}
									{...field}
									// Number inputs give a string from the DOM; coerce before Zod's z.number().
									onChange={(e) =>
										field.onChange(e.target.value === "" ? e.target.value : Number(e.target.value))
									}
								/>
								<FieldDescription className={hint}>
									0 = focused and deterministic, 2 = more varied replies.
								</FieldDescription>
								<FieldError errors={fieldState.error ? [fieldState.error] : undefined} />
							</Field>
						)}
					/>
				</div>

				<Controller
					control={form.control}
					name="systemPrompt"
					render={({ field, fieldState }) => (
						<Field data-invalid={fieldState.invalid || undefined}>
							<FieldLabel htmlFor="systemPrompt" className={cn(fieldLabel, "flex items-center gap-1.5")}>
								System prompt
								<ValidTick show={!fieldState.invalid && (fieldState.isTouched || fieldState.isDirty)} />
							</FieldLabel>
							<Textarea
								id="systemPrompt"
								rows={6}
								aria-invalid={fieldState.invalid}
								className={fieldStateClasses({
									isTouched: fieldState.isTouched,
									isDirty: fieldState.isDirty,
									hasError: fieldState.invalid,
								})}
								{...field}
							/>
							<FieldDescription className={cn(hint, "font-mono text-[11px]")}>
								{field.value?.length ?? 0} / 4000 characters
							</FieldDescription>
							<FieldError errors={fieldState.error ? [fieldState.error] : undefined} />
						</Field>
					)}
				/>

				<Controller
					control={form.control}
					name="isActive"
					render={({ field }) => (
						<Field
							orientation="horizontal"
							className="rounded-lg border border-zinc-800 bg-zinc-900/40 p-3"
						>
							<FieldContent>
								<FieldLabel htmlFor="isActive" className={fieldLabel}>
									AI assistant active
								</FieldLabel>
								<FieldDescription className={hint}>
									Turn the live AI agent on or off for this workspace.
								</FieldDescription>
							</FieldContent>
							<Switch
								id="isActive"
								checked={field.value}
								onCheckedChange={field.onChange}
								className="data-[state=checked]:bg-emerald-500"
							/>
						</Field>
					)}
				/>
			</FieldGroup>

			{submitError && <p className={errorBox}>{submitError}</p>}

			<div className="flex items-center justify-end gap-2 border-t border-zinc-900 pt-4">
				<button type="button" onClick={onTweak} disabled={!hasDirty || pending} className={secondaryButton}>
					Save changes
				</button>
				<button type="submit" disabled={!isValid || pending} className={primaryButton}>
					{pending && <Loader2 className="h-3 w-3 animate-spin" />}
					{pending ? "Saving..." : "Save Initial Setup"}
				</button>
			</div>
		</form>
	);
}
