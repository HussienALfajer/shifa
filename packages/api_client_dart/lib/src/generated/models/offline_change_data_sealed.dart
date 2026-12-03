// coverage:ignore-file
// GENERATED CODE - DO NOT MODIFY BY HAND
// ignore_for_file: type=lint, unused_import, invalid_annotation_target, unnecessary_import

import 'package:json_annotation/json_annotation.dart';

import 'appointment_source.dart';
import 'appointment_status.dart';
import 'offline_counter.dart';
import 'queue_card.dart';
import 'sex.dart';
import 'offline_doctor_day.dart';
import 'offline_appointment.dart';
import 'offline_patient.dart';

part 'offline_change_data_sealed.g.dart';

@JsonSerializable(createFactory: false)
sealed class OfflineChangeDataSealed {
  const OfflineChangeDataSealed();

  factory OfflineChangeDataSealed.fromJson(Map<String, dynamic> json) =>
      OfflineChangeDataSealedDeserializer.tryDeserialize(json);

  Map<String, dynamic> toJson();
}

extension OfflineChangeDataSealedDeserializer on OfflineChangeDataSealed {
  static OfflineChangeDataSealed tryDeserialize(Map<String, dynamic> json) {
    try {
      return OfflineChangeDataSealedOfflineDoctorDay.fromJson(json);
    } catch (_) {}
    try {
      return OfflineChangeDataSealedOfflineAppointment.fromJson(json);
    } catch (_) {}
    try {
      return OfflineChangeDataSealedOfflinePatient.fromJson(json);
    } catch (_) {}

    throw FormatException(
      'Could not determine the correct type for OfflineChangeDataSealed from: $json',
    );
  }
}

@JsonSerializable()
class OfflineChangeDataSealedOfflineDoctorDay extends OfflineChangeDataSealed
    implements OfflineDoctorDay {
  @override
  final QueueCard? card;
  @override
  final List<OfflineCounter> counters;

  const OfflineChangeDataSealedOfflineDoctorDay({
    required this.card,
    required this.counters,
  });

  factory OfflineChangeDataSealedOfflineDoctorDay.fromJson(
    Map<String, dynamic> json,
  ) => _$OfflineChangeDataSealedOfflineDoctorDayFromJson(json);

  @override
  Map<String, dynamic> toJson() =>
      _$OfflineChangeDataSealedOfflineDoctorDayToJson(this);
}

@JsonSerializable()
class OfflineChangeDataSealedOfflineAppointment extends OfflineChangeDataSealed
    implements OfflineAppointment {
  @override
  final DateTime endsAt;
  @override
  final String id;
  @override
  final String memberId;
  @override
  final String patientId;
  @override
  final String? queueId;
  @override
  final String? roomId;
  @override
  final AppointmentSource source;
  @override
  final DateTime startsAt;
  @override
  final AppointmentStatus status;
  @override
  final int? ticketNumber;
  @override
  final String typeId;
  @override
  final DateTime updatedAt;

  const OfflineChangeDataSealedOfflineAppointment({
    required this.endsAt,
    required this.id,
    required this.memberId,
    required this.patientId,
    required this.queueId,
    required this.roomId,
    required this.source,
    required this.startsAt,
    required this.status,
    required this.ticketNumber,
    required this.typeId,
    required this.updatedAt,
  });

  factory OfflineChangeDataSealedOfflineAppointment.fromJson(
    Map<String, dynamic> json,
  ) => _$OfflineChangeDataSealedOfflineAppointmentFromJson(json);

  @override
  Map<String, dynamic> toJson() =>
      _$OfflineChangeDataSealedOfflineAppointmentToJson(this);
}

@JsonSerializable()
class OfflineChangeDataSealedOfflinePatient extends OfflineChangeDataSealed
    implements OfflinePatient {
  @override
  final int ageYears;
  @override
  final String contactPhone;
  @override
  final String displayName;
  @override
  final int fileNumber;
  @override
  final String id;
  @override
  final int noShowCount;
  @override
  final Sex sex;

  const OfflineChangeDataSealedOfflinePatient({
    required this.ageYears,
    required this.contactPhone,
    required this.displayName,
    required this.fileNumber,
    required this.id,
    required this.noShowCount,
    required this.sex,
  });

  factory OfflineChangeDataSealedOfflinePatient.fromJson(
    Map<String, dynamic> json,
  ) => _$OfflineChangeDataSealedOfflinePatientFromJson(json);

  @override
  Map<String, dynamic> toJson() =>
      _$OfflineChangeDataSealedOfflinePatientToJson(this);
}
