// coverage:ignore-file
// GENERATED CODE - DO NOT MODIFY BY HAND
// ignore_for_file: type=lint, unused_import, invalid_annotation_target, unnecessary_import

import 'package:json_annotation/json_annotation.dart';

import 'dental_plan.dart';
import 'free_record.dart';
import 'held_record.dart';
import 'plan_treatment.dart';

part 'patient_plans.g.dart';

@JsonSerializable()
class PatientPlans {
  const PatientPlans({
    required this.free,
    required this.held,
    required this.mayWrite,
    required this.plans,
    required this.treatments,
  });

  factory PatientPlans.fromJson(Map<String, Object?> json) =>
      _$PatientPlansFromJson(json);

  final List<FreeRecord> free;
  final List<HeldRecord> held;
  final bool mayWrite;
  final List<DentalPlan> plans;
  final List<PlanTreatment> treatments;

  Map<String, Object?> toJson() => _$PatientPlansToJson(this);
}
