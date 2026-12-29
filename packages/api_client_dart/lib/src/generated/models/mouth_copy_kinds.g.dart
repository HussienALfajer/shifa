// GENERATED CODE - DO NOT MODIFY BY HAND

part of 'mouth_copy_kinds.dart';

// **************************************************************************
// JsonSerializableGenerator
// **************************************************************************

MouthCopyKinds _$MouthCopyKindsFromJson(Map<String, dynamic> json) =>
    MouthCopyKinds(
      found: $enumDecode(_$FoundKindEnumMap, json['found']),
      has: $enumDecode(_$HasKindEnumMap, json['has']),
      plan: $enumDecode(_$PlanKindEnumMap, json['plan']),
    );

Map<String, dynamic> _$MouthCopyKindsToJson(MouthCopyKinds instance) =>
    <String, dynamic>{
      'found': instance.found,
      'has': instance.has,
      'plan': instance.plan,
    };

const _$FoundKindEnumMap = {FoundKind.found: 'found', FoundKind.watch: 'watch'};

const _$HasKindEnumMap = {HasKind.has: 'has', HasKind.gone: 'gone'};

const _$PlanKindEnumMap = {PlanKind.plan: 'plan', PlanKind.out: 'out'};
