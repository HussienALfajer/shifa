// GENERATED CODE - DO NOT MODIFY BY HAND

part of 'public_branch_choice.dart';

// **************************************************************************
// JsonSerializableGenerator
// **************************************************************************

PublicBranchChoice _$PublicBranchChoiceFromJson(Map<String, dynamic> json) =>
    PublicBranchChoice(
      branch: PublicBranch.fromJson(json['branch'] as Map<String, dynamic>),
      next: json['next'] == null
          ? null
          : NextFree.fromJson(json['next'] as Map<String, dynamic>),
    );

Map<String, dynamic> _$PublicBranchChoiceToJson(PublicBranchChoice instance) =>
    <String, dynamic>{'branch': instance.branch, 'next': instance.next};
