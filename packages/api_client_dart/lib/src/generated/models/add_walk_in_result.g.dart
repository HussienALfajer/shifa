// GENERATED CODE - DO NOT MODIFY BY HAND

part of 'add_walk_in_result.dart';

// **************************************************************************
// JsonSerializableGenerator
// **************************************************************************

AddWalkInResult _$AddWalkInResultFromJson(Map<String, dynamic> json) =>
    AddWalkInResult(
      card: QueueCard.fromJson(json['card'] as Map<String, dynamic>),
      entry: QueueEntry.fromJson(json['entry'] as Map<String, dynamic>),
      patient: WalkInPatientRef.fromJson(
        json['patient'] as Map<String, dynamic>,
      ),
      ticket: json['ticket'],
    );

Map<String, dynamic> _$AddWalkInResultToJson(AddWalkInResult instance) =>
    <String, dynamic>{
      'card': instance.card,
      'entry': instance.entry,
      'patient': instance.patient,
      'ticket': ?instance.ticket,
    };
