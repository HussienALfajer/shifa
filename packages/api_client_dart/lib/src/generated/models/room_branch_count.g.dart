// GENERATED CODE - DO NOT MODIFY BY HAND

part of 'room_branch_count.dart';

// **************************************************************************
// JsonSerializableGenerator
// **************************************************************************

RoomBranchCount _$RoomBranchCountFromJson(Map<String, dynamic> json) =>
    RoomBranchCount(
      active: (json['active'] as num).toInt(),
      archived: (json['archived'] as num).toInt(),
      branchId: json['branchId'] as String,
    );

Map<String, dynamic> _$RoomBranchCountToJson(RoomBranchCount instance) =>
    <String, dynamic>{
      'active': instance.active,
      'archived': instance.archived,
      'branchId': instance.branchId,
    };
